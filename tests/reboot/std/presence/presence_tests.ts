import {
  Application,
  Auth,
  ReaderContext,
  Reboot,
  TokenVerifier,
  allow,
} from "@reboot-dev/reboot";
import { fork } from "child_process";
import { errors_pb } from "@reboot-dev/reboot-api";
import { MousePosition } from "@reboot-dev/reboot-std/presence/mouse_tracker/v1";
import { Subscriber } from "@reboot-dev/reboot-std/presence/subscriber/v1";
import { Presence } from "@reboot-dev/reboot-std/presence/v1";
// eslint-disable-next-line
import { presenceLibrary } from "@reboot-dev/reboot-std/presence/v1";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import * as uuid from "uuid";

class EmptyTokenVerifier extends TokenVerifier {
  async verifyToken(
    context: ReaderContext,
    token?: string
  ): Promise<Auth | null> {
    return new Auth({ userId: token || "default-user" });
  }
}

test("Use Presence Servicers", async (t) => {
  // These tests simply verify that we are properly exporting the Presence servicers
  // to be used in typescript. They aren't meant to thoroughly test any Presence logic.

  let rbt: Reboot;

  t.beforeEach(async () => {
    rbt = new Reboot();
    await rbt.start();
  });

  t.afterEach(async () => {
    await rbt.stop();
  });

  await t.test("Create Subscriber", async (t) => {
    await rbt.up(
      new Application({
        libraries: [presenceLibrary()],
        tokenVerifier: new EmptyTokenVerifier(),
      })
    );

    const context = rbt.createExternalContext("test", { appInternal: true });

    const subscriber = Subscriber.ref("test-id");

    // Should not error.
    await subscriber.create(context);
  });

  await t.test("Subscribe", async (t) => {
    await rbt.up(
      new Application({
        libraries: [presenceLibrary()],
        tokenVerifier: new EmptyTokenVerifier(),
      })
    );

    const context = rbt.createExternalContext("test", { appInternal: true });

    const subscriber = Subscriber.ref("test");
    const presence = Presence.ref("presence-test-id");

    // Should not error.
    await subscriber.create(context);

    // Subsequent call should error.
    try {
      await presence.subscribe(context, {
        subscriberId: subscriber.stateId,
      });

      assert(false);
    } catch (e) {
      assert(e instanceof Presence.SubscribeAborted);
      assert(e.code === 9);
      assert(e.error instanceof errors_pb.FailedPrecondition);
    }
  });

  await t.test("Update Mouse Position", async (t) => {
    await rbt.up(
      new Application({
        libraries: [presenceLibrary()],
        tokenVerifier: new EmptyTokenVerifier(),
      })
    );

    const context = rbt.createExternalContext("test", { appInternal: true });

    const mousePosition = MousePosition.ref("mouse-position-test-id");

    // Should not error.
    await mousePosition.update(context, {
      left: 1,
      top: 2,
    });
  });

  await t.test("Fail Authorization If No Valid Token", async (t) => {
    await rbt.up(
      new Application({
        libraries: [presenceLibrary()],
      })
    );

    // Assert that Subscriber calls cannot be made.
    try {
      let context = rbt.createExternalContext("test-1");
      await Subscriber.ref("test-id").create(context);
      assert(false);
    } catch (e) {
      assert(e instanceof Subscriber.CreateAborted);
      assert(e.code === 7);
      assert(e.error instanceof errors_pb.PermissionDenied);
    }

    // Assert that Presence calls cannot be made.
    try {
      let context = rbt.createExternalContext("test-2");
      await Presence.ref("test-id").subscribe(context, {
        subscriberId: "test-id",
      });
      assert(false);
    } catch (e) {
      assert(e instanceof Presence.SubscribeAborted);
      assert(e.code === 7);
      assert(e.error instanceof errors_pb.PermissionDenied);
    }

    // Assert that MousePosition calls cannot be made.
    try {
      let context = rbt.createExternalContext("test-3");
      await MousePosition.ref("mouse-position-test-id").update(context, {
        left: 1,
        top: 2,
      });
      assert(false);
    } catch (e) {
      assert(e instanceof MousePosition.UpdateAborted);
      assert(e.code === 7);
      assert(e.error instanceof errors_pb.PermissionDenied);
    }
  });

  await t.test(
    "Override default authorizer with allow AuthorizerRule",
    async (t) => {
      await rbt.up(
        new Application({
          libraries: [presenceLibrary({ authorizer: allow() })],
        })
      );

      const context = rbt.createExternalContext("test");

      // Should not error.
      await Subscriber.ref("test-id").create(context);

      // Should not error.
      await MousePosition.ref("mouse-position-test-id").update(context, {
        left: 1,
        top: 2,
      });
    }
  );

  await t.test("Subscriber connection", async (t) => {
    await rbt.up(
      new Application({
        libraries: [presenceLibrary()],
        tokenVerifier: new EmptyTokenVerifier(),
      }),
      {
        // needed so URL starts with http:
        localEnvoy: true,
      }
    );

    let context = rbt.createExternalContext("test-connect");
    let subscriberRef = Subscriber.ref("connect-test-subscriber");

    await subscriberRef.idempotently().create(context);
    let nonce = uuid.v4();

    // Connect the subscriber. The following would work if we could cancel
    // the promise/RPC so the test could end. However, because we can't, we use
    // a subprocess instead. Left here to grab for documentation.

    // let connectFailed = false;
    // const promise = subscriberRef
    //   .connect(context, { nonce })
    //   .catch((_) => {
    //     connectFailed = true;
    //   });

    const subprocess = fork(
      "./tests/reboot/std/presence/subscriber_connect.js",
      [rbt.url(), subscriberRef.stateId, nonce]
    );

    let attempt = 0;
    while (true) {
      try {
        await subscriberRef
          .idempotently(`attempt-${attempt}`)
          .toggle(context, { nonce });
      } catch (e) {
        if (
          e instanceof Subscriber.ToggleAborted &&
          e.error instanceof errors_pb.NotFound
        ) {
          attempt++;
          continue;
        } else {
          break;
        }
      }

      await Presence.ref("connect-test").subscribe(context, {
        subscriberId: subscriberRef.stateId,
      });
      break;
    }

    let { present } = await subscriberRef.status(context);
    assert(present);

    // Tell the child process it can exit.
    subprocess.send("");

    await new Promise<void>((resolve, reject) => {
      subprocess.on("exit", (code, signal) => {
        if (code === 0) {
          resolve();
        } else if (signal === null) {
          reject(new Error(`Child exited with code ${code}`));
        } else {
          reject(new Error(`Child exited with signal ${signal}`));
        }
      });
    });
  });
});
