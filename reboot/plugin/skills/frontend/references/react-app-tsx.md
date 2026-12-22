---
title: React App.tsx — Generated Hooks and Component Patterns
impact: HIGH
impactDescription: The generated `use<Type>()` hook returns reader subscriptions and mutation functions; both go directly to the Reboot backend. Reboot snake_case Python field names become camelCase in TypeScript. Each `App.tsx` lives next to a CSS module and consumes the per-UI props passed via `UI(request=...)`.
tags: react, app-tsx, hooks, useType, css-module, snake-camel, app-tsx-example, lists, pagination, ordered-map
---

## React App.tsx — Generated Hooks and Component Patterns

`frontend/mcp/<ui-name>/App.tsx` is the React component for one UI.

> **The generated client contract is shared with web apps** — the
> `use<Type>()` overloads, the `Use<Type>Api` surface, the three
> fields a reader returns, why mutations resolve to
> `{ response, aborted }` instead of throwing, and the typed error
> classes are all in
> [`react-generated-client.md`](react-generated-client.md).
> Read that for the shapes; this file covers what is specific to a
> UI rendered inside an MCP host.

```tsx
import { useCounter } from "@api/<pkg>/v1/<name>_rbt_react";

// useCounter() connects to the Counter state instance.
const counter = useCounter();

// Reader (a live subscription — pushed on every change):
const { response } = counter.useGet();
const value = response?.value ?? 0;

// Mutation (resolves to `{ response, aborted }` — it never throws):
const { aborted } = await counter.increment({ amount: 1 });
```

For list state, the same pattern applies — use the generated hook for
the application type and call its methods:

```tsx
// Python from_index -> TypeScript fromIndex (camelCase).
await myType.reorderItem({ fromIndex: 0, toIndex: 1 });
await myType.addItem({ text: "New item" });
```

## Actor ID Resolution: Zero-Arg `use<Type>()` for UIs on the Type

For a `UI()` declared on an application `Type` (e.g.
`Person.show=UI(...)`, `Counter.show_clicker=UI(...)`), call the
generated `use<Type>()` hook with **no arguments**:

```tsx
// Counter.show_clicker=UI(...) → `useCounter()` auto-resolves.
const counter = useCounter();

// Person.show=UI(...) → `usePerson()` auto-resolves.
const person = usePerson();
```

The hook reads the actor ID from `toolData.ids["<pkg>.<Type>"]`,
which the framework populates from the MCP tool call's target.
That target is the state ID the AI passes when invoking the
generated `<type>_<method>` tool — so the React UI always
materializes for exactly the entity the AI asked about. No
props plumbing, no risk of cross-wiring entity IDs.

For UIs declared on `User`, or any component that needs to talk
to a different entity than the tool-call target, pass an
explicit `{id: ...}`:

```tsx
// Reading a related Person whose ID came from the current
// Person's relationships list.
const relatedPerson = usePerson({ id: relationship.otherPersonId });
```

If you need direct access to the tool-call inputs (e.g. for a
follow-up read or to follow a navigation chain to another
entity of the same Type), `useMcpToolData()` from
`@reboot-dev/reboot-react` returns the raw `{ids, ...}` object
the framework received.

## Generated React Imports

```tsx
import {
  type DashboardConfig,
  useCounter,
} from "@api/<pkg>/v1/<name>_rbt_react";
```

- The hook is `use<TypeName>()` — `useCounter()`, `useInventory()`,
  etc.
- The import path is `@api/<pkg>/v1/<name>_rbt_react`. The `@api`
  alias comes from `reboot({ apiPath })` in `vite.config.ts`, with the
  matching `paths` entry in `tsconfig`; a relative import works too.
- Frontend Request/Response types are Zod-validated; the same
  `<MethodPascalCase>Request`/`<MethodPascalCase>Response` rule
  applies on the TypeScript side.

## Full Counter `App.tsx` Example

```tsx
import { useEffect, useRef, useState, type FC } from "react";
import { useCounter } from "@api/mcp_app_counter/v1/counter_rbt_react";
import css from "./App.module.css";

export const ClickerApp: FC = () => {
  const [isPending, setIsPending] = useState(false);
  const counter = useCounter();
  const { response, isLoading } = counter.useGet();

  const prevValueRef = useRef<number | null>(null);
  const [trend, setTrend] = useState<"up" | "down" | "same" | null>(null);

  const value = response?.value ?? 0;

  useEffect(() => {
    if (response?.value !== undefined) {
      if (prevValueRef.current !== null) {
        if (response.value > prevValueRef.current) {
          setTrend("up");
        } else if (response.value < prevValueRef.current) {
          setTrend("down");
        } else {
          setTrend("same");
        }
      }
      prevValueRef.current = response.value;
    }
  }, [response?.value]);

  const handleIncrement = async () => {
    setIsPending(true);
    try {
      await counter.increment({ amount: 1 });
    } finally {
      setIsPending(false);
    }
  };

  const handleDecrement = async () => {
    setIsPending(true);
    try {
      await counter.decrement({ amount: 1 });
    } finally {
      setIsPending(false);
    }
  };

  const trendIcon = trend === "up" ? "↑" : trend === "down" ? "↓" : "→";
  const trendClass =
    trend === "up" ? css.trendUp : trend === "down" ? css.trendDown : "";

  if (isLoading && response === undefined) {
    return (
      <div className={css.container}>
        <div className={css.loading}>loading...</div>
      </div>
    );
  }

  return (
    <div className={css.container}>
      <div className={css.row}>
        <button
          onClick={handleDecrement}
          disabled={isPending}
          className={css.buttonDecrement}
        >
          −
        </button>
        <div className={css.valueGroup}>
          <div
            className={`${css.counter} ${trendClass} ${
              isPending ? css.pending : ""
            }`}
          >
            {value}
          </div>
          {trend && (
            <span className={`${css.trend} ${trendClass}`}>{trendIcon}</span>
          )}
        </div>
        <button
          onClick={handleIncrement}
          disabled={isPending}
          className={css.buttonIncrement}
        >
          +
        </button>
      </div>
      <span className={`${css.syncStatus} ${isPending ? css.visible : ""}`}>
        syncing...
      </span>
    </div>
  );
};
```

## `frontend/mcp/<ui-name>/App.module.css`

```css
.container {
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-mono);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 24px 20px 16px;
  gap: 12px;
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.valueGroup {
  display: flex;
  align-items: baseline;
  gap: 4px;
  min-width: 80px;
  justify-content: center;
}

.counter {
  font-size: 36px;
  font-weight: bold;
  color: var(--color-text);
  transition: color 0.15s ease, opacity 0.15s ease;
}

.counter.pending {
  opacity: 0.7;
}

.counter.trendUp {
  color: var(--color-green);
  text-shadow: 0 0 12px rgba(74, 222, 128, 0.25);
}

.counter.trendDown {
  color: var(--color-pink);
  text-shadow: 0 0 12px rgba(244, 114, 182, 0.25);
}

.trend {
  font-size: 18px;
  font-weight: bold;
  transition: color 0.15s ease;
}

.trendUp {
  color: var(--color-green);
}

.trendDown {
  color: var(--color-pink);
}

.button {
  width: 40px;
  height: 40px;
  font-size: 20px;
  font-family: var(--font-mono);
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
  display: flex;
  align-items: center;
  justify-content: center;
}

.button:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.buttonIncrement {
  composes: button;
  background: var(--color-green);
  color: var(--color-bg-dark);
}

.buttonDecrement {
  composes: button;
  background: var(--color-pink);
  color: var(--color-bg-dark);
}

.syncStatus {
  color: var(--color-yellow);
  font-size: 11px;
  height: 14px;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.syncStatus.visible {
  opacity: 1;
}

.loading {
  color: var(--color-text-muted);
  font-size: 12px;
}
```

Adapt the CSS module to your app's needs. The CSS variables from
`index.css` provide consistent theming.

## A List of State Objects

The Counter example above shows one state object. When each item of a
list is its own state `Type`, the parent's reader returns the items'
IDs, and one component per item calls that item's own hook. Each item
then updates by itself.

The backend is Shape C in `python/references/state-collections.md`:
`list_people` on `User` returns `person_ids` and a `next_cursor`, and
each `Person` has a `get` reader of its own.

```tsx
import { useState, type FC } from "react";
import { usePerson, useUser } from "@api/<pkg>/v1/<name>_rbt_react";

const PersonRow: FC<{ id: string }> = ({ id }) => {
  const person = usePerson({ id });
  const { response } = person.useGet();

  if (response === undefined) {
    return <li>loading...</li>;
  }
  return <li>{response.name}</li>;
};

// The signed-in user's ID comes from the parent, which shows this
// only once the ID is known.
export const PeopleList: FC<{ userId: string }> = ({ userId }) => {
  const user = useUser({ id: userId });
  const [cursor, setCursor] = useState("");
  const { response } = user.useListPeople({ cursor });

  if (response === undefined) {
    return <div>loading...</div>;
  }
  return (
    <div>
      <ul>
        {response.personIds.map((id) => (
          <PersonRow key={id} id={id} />
        ))}
      </ul>
      {response.nextCursor && (
        <button onClick={() => setCursor(response.nextCursor)}>
          Next page
        </button>
      )}
    </div>
  );
};
```

`Person`'s `get` needs an authorizer that lets this user read it,
because the browser calls it directly. `range`'s `start_key` is
inclusive, so the next page starts with the last row of this one; see
`python/references/stdlib-ordered-map.md`.

**When the rows should appear together**, pass `{ suspense: true }` to
each row's reader, as in `person.useGet({}, { suspense: true })`, and
put one `<Suspense fallback={...}>` around the list. It needs React 19
or later, and the MCP App setup installs React 18. A backend method
that returns every row in one call is an optimization for when that is
still too slow, and the user decides on it:
[What the Frontend Reads](../../build/references/designing-the-model.md#what-the-frontend-reads).
