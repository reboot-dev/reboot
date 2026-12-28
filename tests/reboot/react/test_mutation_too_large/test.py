import asyncio
import os
from reboot.aio.external import ExternalContext
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions
from selenium.webdriver.support.wait import WebDriverWait
from tests.reboot.greeter_rbt import Greeter
from tests.reboot.react.web_driver_runner import web_driver


async def test(context: ExternalContext, uri: str):
    """Tests that a mutation too large for the backend to accept aborts
    with `ResourceExhausted`, and that a later mutation on the same
    state still completes."""
    state_id = 'actor-test-mutation-too-large'

    await Greeter.idempotently(f"Create '{state_id}'").Create(
        context,
        state_id,
        title='Count',
        name='Chocula',
        adjective='tasty',
    )

    def run_selenium_test():
        with web_driver(
            uri=uri,
            bundle_js_path=os.path.join(
                os.path.dirname(__file__), 'bundle.js'
            ),
        ) as (driver, port):
            driver.get(f'http://127.0.0.1:{port}/')
            wait = WebDriverWait(driver, 10)

            wait.until(
                expected_conditions.text_to_be_present_in_element(
                    (By.ID, 'render'),
                    'Hi Jonathan, I am Count Chocula the tasty',
                )
            )

            driver.find_element_by_id('tooLarge').click()

            wait.until(
                expected_conditions.text_to_be_present_in_element(
                    (By.ID, 'tooLargeError'),
                    'rbt.v1alpha1.ResourceExhausted',
                )
            )

            driver.find_element_by_id('small').click()

            wait.until(
                expected_conditions.text_to_be_present_in_element(
                    (By.ID, 'render'),
                    'Hi Jonathan, I am Count Chocula the funky',
                )
            )

    # We execute the Selenium test in a separate thread to not block the
    # event loop.
    await asyncio.to_thread(run_selenium_test)
