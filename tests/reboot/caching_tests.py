import unittest
from reboot.aio.applications import Application
from reboot.aio.caching import (
    ALL,
    Caching,
    Gigabytes,
    Megabytes,
    _All,
    available_memory_bytes,
    replica_memory_limit_bytes,
)
from reboot.aio.caching import logger as caching_logger
from reboot.aio.exceptions import InputError
from reboot.aio.state_managers import (
    DEFAULT_MEMOIZE_CACHE_CAPACITY_BYTES,
    MEMOIZE_TYPE_NAME,
    SidecarStateManager,
)
from reboot.aio.tests import Reboot, temporary_environ
from reboot.aio.types import StateTypeName
from reboot.memoize.v1.memoize_rbt import Memoize
from reboot.settings import ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES
from tests.reboot.greeter_rbt import Greeter
from tests.reboot.greeter_servicers import MyGreeterServicer
from tests.reboot.pydantic.implicit_constructor_with_defaults.servicer import (
    DefaultValuesTestServicer,
)
from tests.reboot.pydantic.implicit_constructor_with_defaults.servicer_api import (
    State as DefaultValuesTestState,
)
from tests.reboot.pydantic.implicit_constructor_with_defaults.servicer_api_rbt import (
    DefaultValuesTest,
)
from typing import Any, Optional
from unittest import mock


# A state type of the application in the tests below that `caching`
# never names, so that the shared cache holds it.
OTHER_STATE_TYPE_NAME = StateTypeName("tests.reboot.Other")


class CachingTest(unittest.TestCase):

    def test_megabytes_and_gigabytes_are_bytes(self) -> None:
        self.assertEqual(Megabytes(10), 10 * 1024 * 1024)
        self.assertEqual(Gigabytes(2), 2 * 1024 * 1024 * 1024)

    def test_from_state_types(self) -> None:
        caching = Caching.from_state_types(
            {
                Greeter: Megabytes(10),
                ALL: Gigabytes(2),
            }
        )

        self.assertEqual(
            caching.capacity_bytes_by_state_type,
            {Greeter.__state_type_name__: Megabytes(10)},
        )
        self.assertEqual(caching.shared_capacity_bytes, Gigabytes(2))

    def test_from_no_state_types(self) -> None:
        caching = Caching.from_state_types(None)

        self.assertEqual(caching.capacity_bytes_by_state_type, {})
        self.assertIsNone(caching.shared_capacity_bytes)

    def test_key_that_is_not_a_state_type(self) -> None:
        with self.assertRaises(TypeError):
            Caching.from_state_types({str: Megabytes(10)})

    def test_key_that_is_the_model_of_a_pydantic_state(self) -> None:
        # The model that a Pydantic API gives as a type's `state` does
        # not name the state type: the generated class does.
        with self.assertRaises(TypeError):
            Caching.from_state_types({DefaultValuesTestState: Megabytes(10)})

    def test_capacity_that_is_not_a_number_of_bytes(self) -> None:
        not_bytes: Any = {Greeter: "10MB"}

        with self.assertRaises(TypeError):
            Caching.from_state_types(not_bytes)

        with self.assertRaises(ValueError):
            Caching.from_state_types({Greeter: -1})

    def test_split(self) -> None:
        caching = Caching.from_state_types(
            {
                Greeter: Megabytes(10),
                ALL: Gigabytes(2),
            }
        ).split(servers=2)

        self.assertEqual(
            caching.capacity_bytes_by_state_type,
            {Greeter.__state_type_name__: Megabytes(5)},
        )
        self.assertEqual(caching.shared_capacity_bytes, Gigabytes(1))

    def _with_defaults(
        self,
        caching: Optional[dict[type | _All, int]],
        *,
        available_memory_bytes: Optional[int],
        state_type_names: tuple[StateTypeName, ...] = (
            Greeter.__state_type_name__,
            MEMOIZE_TYPE_NAME,
            OTHER_STATE_TYPE_NAME,
        ),
    ) -> Caching:
        """Helper that completes `caching` with a default of 64 MB for
        `Memoize`, for an application with the state types
        `state_type_names` on a replica with `available_memory_bytes`
        of memory.
        """
        return Caching.from_state_types(caching).with_defaults(
            default_capacity_bytes_by_state_type={
                MEMOIZE_TYPE_NAME: Megabytes(64)
            },
            state_type_names=state_type_names,
            available_memory_bytes=available_memory_bytes,
        )

    def test_with_defaults_completes_what_is_left_out(self) -> None:
        caching = self._with_defaults(
            {Greeter: Megabytes(10)},
            available_memory_bytes=Gigabytes(4),
        )

        self.assertEqual(
            caching.capacity_bytes_by_state_type,
            {
                Greeter.__state_type_name__: Megabytes(10),
                MEMOIZE_TYPE_NAME: Megabytes(64),
            },
        )
        # `ALL` gets what the other two leave of half of the memory.
        self.assertEqual(
            caching.shared_capacity_bytes,
            Gigabytes(2) - Megabytes(10) - Megabytes(64),
        )

    def test_with_defaults_keeps_what_was_asked_for(self) -> None:
        caching = self._with_defaults(
            {
                Memoize: Megabytes(8),
                ALL: Megabytes(100),
            },
            available_memory_bytes=Gigabytes(4),
        )

        self.assertEqual(
            caching.capacity_bytes_by_state_type,
            {MEMOIZE_TYPE_NAME: Megabytes(8)},
        )
        self.assertEqual(caching.shared_capacity_bytes, Megabytes(100))

    def test_with_defaults_refuses_more_than_the_limit(self) -> None:
        # Exactly 80% of the memory fits, with the 64 MB of `Memoize`.
        with self.assertLogs(caching_logger, level="WARNING"):
            self._with_defaults(
                {
                    Greeter: Gigabytes(2),
                    ALL: Gigabytes(6) - Megabytes(64),
                },
                available_memory_bytes=Gigabytes(10),
            )

        with self.assertRaises(InputError) as raised:
            self._with_defaults(
                {
                    Greeter: Gigabytes(2),
                    ALL: Gigabytes(7),
                },
                available_memory_bytes=Gigabytes(10),
            )

        reason = raised.exception.reason
        self.assertIn("add up to `9.1 GiB`", reason)
        self.assertIn("has `10.0 GiB` of memory", reason)
        self.assertIn("at most `8.0 GiB`", reason)
        self.assertIn(f"  `{Greeter.__state_type_name__}`: `2.0 GiB`\n", reason)
        self.assertIn(f"  `{MEMOIZE_TYPE_NAME}`: `64.0 MiB` (default)", reason)
        self.assertIn("  `ALL`: `7.0 GiB`", reason)

    def test_with_defaults_always_gives_memoize_its_default(self) -> None:
        # The application leaves 50 MB under the 80% limit of 3.2 GB,
        # less than the 64 MB that `Memoize` gets regardless.
        with self.assertRaises(InputError) as raised:
            self._with_defaults(
                {
                    Greeter: Gigabytes(3) + Megabytes(82),
                    ALL: Megabytes(72),
                },
                available_memory_bytes=Gigabytes(4),
            )

        self.assertIn(
            f"  `{MEMOIZE_TYPE_NAME}`: `64.0 MiB` (default)",
            raised.exception.reason,
        )

        # With room for it, `Memoize` gets all of its default.
        with self.assertLogs(caching_logger, level="WARNING"):
            caching = self._with_defaults(
                {
                    Greeter: Gigabytes(3),
                    ALL: Megabytes(100),
                },
                available_memory_bytes=Gigabytes(4),
            )

        self.assertEqual(
            caching.capacity_bytes_by_state_type[MEMOIZE_TYPE_NAME],
            Megabytes(64),
        )

    def test_with_defaults_warns_above_half_of_the_memory(self) -> None:
        # Exactly half of the memory, with the 64 MB of `Memoize`, does
        # not warn.
        with self.assertNoLogs(caching_logger, level="WARNING"):
            self._with_defaults(
                {ALL: Gigabytes(5) - Megabytes(64)},
                available_memory_bytes=Gigabytes(10),
            )

        with self.assertLogs(caching_logger, level="WARNING") as logs:
            caching = self._with_defaults(
                {ALL: Gigabytes(6)},
                available_memory_bytes=Gigabytes(10),
            )

        self.assertEqual(len(logs.output), 1)
        self.assertIn("add up to `6.1 GiB`", logs.output[0])
        self.assertIn("half of the `10.0 GiB` of memory", logs.output[0])
        self.assertIn("  `ALL`: `6.0 GiB`", logs.output[0])

        # The application gets what it asked for.
        self.assertEqual(caching.shared_capacity_bytes, Gigabytes(6))

    def test_with_defaults_fits_the_defaults_to_the_memory(self) -> None:
        # Half of the memory is 160 MB: `Memoize` gets its 64 MB and
        # `ALL` what is left of that half.
        caching = self._with_defaults(
            None,
            available_memory_bytes=Megabytes(320),
        )

        self.assertEqual(
            caching.capacity_bytes_by_state_type,
            {MEMOIZE_TYPE_NAME: Megabytes(64)},
        )
        self.assertEqual(caching.shared_capacity_bytes, Megabytes(96))

    def test_with_defaults_never_warns_about_the_defaults(self) -> None:
        for memory_bytes in [
            Megabytes(256),
            Megabytes(512),
            Gigabytes(4),
            Gigabytes(512),
        ]:
            with self.subTest(memory_bytes=memory_bytes):
                with self.assertNoLogs(caching_logger, level="WARNING"):
                    caching = self._with_defaults(
                        None,
                        available_memory_bytes=memory_bytes,
                    )

                self.assertLessEqual(
                    sum(caching.capacity_bytes_by_state_type.values()) +
                    (caching.shared_capacity_bytes or 0),
                    memory_bytes * 0.8,
                )

    def test_with_defaults_needs_all_when_nothing_is_left_for_it(
        self
    ) -> None:
        # The application takes 150 MB of the 160 MB that half of the
        # memory is, and `Memoize` 64 MB more: nothing is left of that
        # half for `ALL`.
        with self.assertRaises(InputError) as raised:
            self._with_defaults(
                {Greeter: Megabytes(150)},
                available_memory_bytes=Megabytes(320),
            )

        reason = raised.exception.reason
        self.assertIn("take all of the `160.0 MiB`", reason)
        self.assertIn(f"share: `{OTHER_STATE_TYPE_NAME}`.", reason)
        self.assertIn("`caching={ALL: Megabytes(64)}`", reason)
        self.assertIn(f"  `{Greeter.__state_type_name__}`: `150.0 MiB`", reason)
        self.assertIn(f"  `{MEMOIZE_TYPE_NAME}`: `64.0 MiB`", reason)

        # Neither does the default of `Memoize` alone on a replica with
        # 128 MB, half of which it takes.
        with self.assertRaises(InputError):
            self._with_defaults(
                None,
                available_memory_bytes=Megabytes(128),
            )

        # Giving `ALL` a capacity of its own starts.
        caching = self._with_defaults(
            {
                Greeter: Megabytes(150),
                ALL: Megabytes(8),
            },
            available_memory_bytes=Megabytes(320),
        )

        self.assertEqual(caching.shared_capacity_bytes, Megabytes(8))

    def test_with_defaults_needs_no_shared_cache_when_all_are_named(
        self
    ) -> None:
        # Every state type of the application has a cache of its own,
        # which together take all of half of the memory: the shared
        # cache holds nothing, so it needs no capacity.
        for available_memory_bytes in [Megabytes(320), None]:
            with self.subTest(available_memory_bytes=available_memory_bytes):
                caching = self._with_defaults(
                    {Greeter: Megabytes(150)},
                    available_memory_bytes=available_memory_bytes,
                    state_type_names=(
                        Greeter.__state_type_name__,
                        MEMOIZE_TYPE_NAME,
                    ),
                )

                self.assertEqual(
                    caching.capacity_bytes_by_state_type,
                    {
                        Greeter.__state_type_name__: Megabytes(150),
                        MEMOIZE_TYPE_NAME: Megabytes(64),
                    },
                )
                self.assertEqual(caching.shared_capacity_bytes, 0)

    def test_with_defaults_without_known_memory(self) -> None:
        # Without the memory, nothing is checked against it.
        caching = self._with_defaults(
            {ALL: Gigabytes(1000)},
            available_memory_bytes=None,
        )

        self.assertEqual(
            caching.capacity_bytes_by_state_type,
            {MEMOIZE_TYPE_NAME: Megabytes(64)},
        )
        self.assertEqual(caching.shared_capacity_bytes, Gigabytes(1000))

    def test_with_defaults_needs_the_shared_capacity_without_memory(
        self
    ) -> None:
        with self.assertRaises(InputError) as raised:
            self._with_defaults(
                {Greeter: Megabytes(10)},
                available_memory_bytes=None,
            )

        self.assertIn(
            "Could not find out how much memory",
            raised.exception.reason,
        )
        self.assertIn(
            f"own in: `{OTHER_STATE_TYPE_NAME}`.",
            raised.exception.reason,
        )
        self.assertIn("`caching={ALL: Gigabytes(1)}`", raised.exception.reason)

    def test_available_memory_bytes(self) -> None:
        memory_bytes = available_memory_bytes()

        # This machine reports its memory, and it has more than the
        # 64 MB that the smallest cache takes by default.
        assert memory_bytes is not None
        self.assertGreater(memory_bytes, Megabytes(64))

    def test_available_memory_bytes_is_the_limit_of_the_platform(
        self
    ) -> None:
        temporary_environ(
            self,
            {ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES: str(Megabytes(32))},
        )

        self.assertEqual(available_memory_bytes(), Megabytes(32))

    def test_available_memory_bytes_ignores_a_limit_beyond_the_machine(
        self
    ) -> None:
        # The limit from the platform can lower the memory found, but
        # never raise it: twice what this machine has changes nothing.
        memory_bytes = available_memory_bytes()
        assert memory_bytes is not None

        temporary_environ(
            self,
            {ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES: str(memory_bytes * 2)},
        )

        self.assertEqual(available_memory_bytes(), memory_bytes)

    def test_available_memory_bytes_with_a_limit_that_is_not_bytes(
        self
    ) -> None:
        temporary_environ(
            self,
            {ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES: "4Gi"},
        )

        with self.assertRaises(InputError) as raised:
            available_memory_bytes()

        self.assertIn("`4Gi`", raised.exception.reason)


class ConfigurationCachingTest(unittest.TestCase):
    """Tests of how an application's `caching` is checked when its
    configuration is validated, as a config pod on Reboot Cloud does."""

    def test_replica_memory_limit_bytes(self) -> None:
        self.assertIsNone(replica_memory_limit_bytes())

        temporary_environ(
            self,
            {ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES: str(Gigabytes(4))},
        )
        self.assertEqual(replica_memory_limit_bytes(), Gigabytes(4))

    def test_capacities_beyond_the_limit_of_a_replica(self) -> None:
        temporary_environ(
            self,
            {ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES: str(Gigabytes(4))},
        )
        with self.assertRaises(InputError) as raised:
            Application(
                servicers=[MyGreeterServicer],
                caching={Greeter: Megabytes(3600)},
            )._require_caching_to_fit_a_replica()
        self.assertIn("`tests.reboot.Greeter`", str(raised.exception))

    def test_capacities_within_the_limit_of_a_replica(self) -> None:
        temporary_environ(
            self,
            {ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES: str(Gigabytes(4))},
        )
        Application(
            servicers=[MyGreeterServicer],
            caching={Greeter: Megabytes(256)},
        )._require_caching_to_fit_a_replica()

    def test_config_pod_without_the_limit_of_a_replica(self) -> None:
        with self.assertRaises(AssertionError) as raised:
            Application(
                servicers=[MyGreeterServicer],
            )._require_caching_to_fit_a_replica()
        self.assertIn(
            f"`{ENVVAR_REBOOT_REPLICA_MEMORY_LIMIT_BYTES}`",
            str(raised.exception),
        )


class ApplicationCachingTest(unittest.IsolatedAsyncioTestCase):

    async def asyncSetUp(self) -> None:
        self.rbt = Reboot()
        await self.rbt.start()

    async def asyncTearDown(self) -> None:
        await self.rbt.stop()

    async def _up(self, application: Application) -> list[dict[str, Any]]:
        """Helper that brings up `application` on two servers and
        returns the keyword arguments that each server's
        `SidecarStateManager` was constructed with.
        """
        state_manager_kwargs: list[dict[str, Any]] = []

        def construct(**kwargs: Any) -> SidecarStateManager:
            state_manager_kwargs.append(kwargs)
            return SidecarStateManager(**kwargs)

        # Give the replica a fixed amount of memory, so that what fits
        # does not depend on the machine that the test runs on.
        with mock.patch(
            'reboot.controller.server_managers.SidecarStateManager',
            construct,
        ), mock.patch(
            'reboot.controller.server_managers.available_memory_bytes',
            return_value=Gigabytes(8),
        ):
            await self.rbt.up(application, servers=2)

        self.assertEqual(len(state_manager_kwargs), 2)

        return state_manager_kwargs

    async def test_servers_share_the_capacities_of_caching(self) -> None:
        for kwargs in await self._up(
            Application(
                servicers=[MyGreeterServicer],
                caching={
                    Greeter: Megabytes(10),
                    ALL: Gigabytes(2),
                },
            )
        ):
            self.assertEqual(
                kwargs['capacity_bytes_by_state_type'],
                {
                    Greeter.__state_type_name__: Megabytes(5),
                    MEMOIZE_TYPE_NAME: DEFAULT_MEMOIZE_CACHE_CAPACITY_BYTES // 2,
                },
            )
            self.assertEqual(
                kwargs['shared_capacity_bytes'],
                Gigabytes(1),
            )

    async def test_default_capacities(self) -> None:
        for kwargs in await self._up(
            Application(servicers=[MyGreeterServicer])
        ):
            self.assertEqual(
                kwargs['capacity_bytes_by_state_type'],
                {MEMOIZE_TYPE_NAME: DEFAULT_MEMOIZE_CACHE_CAPACITY_BYTES // 2},
            )
            # The replica has 8 GB: `ALL` gets what `Memoize` leaves
            # of half of that, and each of the two servers half of it.
            self.assertEqual(
                kwargs['shared_capacity_bytes'],
                (Gigabytes(4) - DEFAULT_MEMOIZE_CACHE_CAPACITY_BYTES) // 2,
            )

    async def test_state_type_of_a_pydantic_api(self) -> None:
        for kwargs in await self._up(
            Application(
                servicers=[DefaultValuesTestServicer],
                caching={DefaultValuesTest: Megabytes(10)},
            )
        ):
            self.assertEqual(
                kwargs['capacity_bytes_by_state_type'],
                {
                    DefaultValuesTest.__state_type_name__: Megabytes(5),
                    MEMOIZE_TYPE_NAME: DEFAULT_MEMOIZE_CACHE_CAPACITY_BYTES // 2,
                },
            )

    async def test_shared_cache_holds_the_state_types_of_reboot(
        self
    ) -> None:
        # Naming only the application's own state type leaves the state
        # types that Reboot adds to every application to the shared
        # cache, which gets nothing of the 4 GB that is half of the
        # memory.
        with self.assertRaises(InputError) as raised:
            await self._up(
                Application(
                    servicers=[MyGreeterServicer],
                    caching={Greeter: Gigabytes(4)},
                )
            )

        self.assertIn(
            "`rbt.v1alpha1.application.Application`",
            raised.exception.reason,
        )

    async def test_capacities_beyond_the_memory_are_refused(self) -> None:
        with self.assertRaises(InputError) as raised:
            await self._up(
                Application(
                    servicers=[MyGreeterServicer],
                    caching={ALL: Gigabytes(7)},
                )
            )

        self.assertIn("add up to `7.1 GiB`", raised.exception.reason)


if __name__ == '__main__':
    unittest.main()
