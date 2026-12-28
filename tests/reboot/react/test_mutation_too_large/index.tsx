import { RebootClientProvider } from "@reboot-dev/reboot-react";
import { StrictMode, useState } from "react";
import ReactDOM from "react-dom/client";
import { useGreeter } from "../../greeter_rbt_react";

const ID = "actor-test-mutation-too-large";

// More than the 1 MiB that the backend accepts in a single message.
const TOO_LARGE_ADJECTIVE = "a".repeat(2 * 1024 * 1024);

const App = () => {
  const greeter = useGreeter({ id: ID });

  const { response } = greeter.useGreet({ name: "Jonathan" });

  const [tooLargeError, setTooLargeError] = useState<string>();

  const handleTooLargeClick = async () => {
    const { aborted } = await greeter.setAdjective({
      adjective: TOO_LARGE_ADJECTIVE,
    });

    if (aborted !== undefined) {
      setTooLargeError(aborted.error.getType().typeName);
    }
  };

  const handleSmallClick = () => {
    greeter.setAdjective({ adjective: "funky" });
  };

  if (response === undefined) return <>Loading...</>;

  return (
    <div className="App">
      <h1 id="render">{response.message}</h1>
      <h1 id="tooLargeError">{tooLargeError !== undefined && tooLargeError}</h1>
      <button id="tooLarge" onClick={handleTooLargeClick}>
        Set Too Large Adjective
      </button>
      <button id="small" onClick={handleSmallClick}>
        Set Small Adjective
      </button>
    </div>
  );
};

export const render = (url: string) => {
  const root = ReactDOM.createRoot(document.getElementById("root"));

  root.render(
    <StrictMode>
      <RebootClientProvider url={url} offlineCacheEnabled>
        <App />
      </RebootClientProvider>
    </StrictMode>
  );
};
