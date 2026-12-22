---
title: Designing the Model
impact: CRITICAL
impactDescription: The state model is the foundation. Getting entities, field types, or method types wrong means regenerating everything across 12+ files.
tags: design, state-model, decomposition, ordered-map, lists
---

# Designing the Model

How to decide an application's state types, their properties and their
methods, and how to describe them to the person who reviews them. The
[`build` skill](../SKILL.md) reads this in its model phase, and the
[`prototype` skill](../../prototype/SKILL.md) in its design.

## State Model Assessment

Before writing code, analyze the user's request:

1. **Application types — decompose aggressively.** List every
   distinct entity the user is going to add / edit / list / find
   over time (people, posts, tasks, todos, events, documents,
   accounts, …). **Each entity becomes its own `Type` with its own
   state**, even when "each User only has a few of them". Anything
   you can imagine the user `add`-ing / `remove`-ing / `find`-ing by
   name has its own identity and belongs in its own actor. The
   default wrong move is packing everything into one parent's state
   as `list[Person]` (or `list[Post]`, `list[Task]`, …) — that
   flattens N actors into one, prevents per-entity auth/methods,
   and forces a full rewrite when the collection grows. A
   collection your app **syncs or scrapes from an external
   system** (a GitHub repo's issues, a mailbox, an RSS feed) is an
   entity collection too — and unbounded by definition — even
   though the user never "adds" to it directly. See
   `python/references/state-collections.md` Step 1 for the full
   decomposition signal list.
2. **The `User` type.** Whether the app has one, and what it does,
   is among the front end's design items
   ([What Each Front End Adds](build-steps.md#what-each-front-end-adds)).
3. **Container shape for each collection.** Once an entity is its
   own `Type`, the parent (typically `User`) stores **references**,
   not objects. Three shapes (full table + worked PRM example in
   `python/references/state-collections.md`):

   - **Shape A**, `list[Sub]` of non-state `Model`s — for bounded sub-records
     that genuinely belong with the parent (line items on an Order,
     tags on a Post). NOT for entity collections.
   - **Shape B**, `list[str]` of foreign state IDs — when the collection of
     entity IDs is bounded (low hundreds, occasionally low
     thousands) and you always read it whole.
   - **Shape C**, `OrderedMap` of foreign state IDs — when the collection
     grows without bound, needs pagination, range queries, or
     ordered iteration. The default choice for any "list of
     things the user keeps adding to" (people in a PRM, posts
     on a blog, messages in a thread) and for anything synced
     from an external source (a repo's issues, a mailbox).

   **Boundedness is a domain fact, not a number you pick.** If you
   catch yourself adding a size cap (`MAX_ITEMS = 40`) so a
   collection counts as "bounded" and qualifies for `list[Sub]` or
   `list[str]`, it is unbounded — use `OrderedMap`. Externally-
   synced collections are always `OrderedMap`. The boundedness
   guard in `python/references/state-collections.md` has the full
   rule.

4. **Creation methods**: How are instances of application types
   created? When the design includes a `User`, each gets a
   `Transaction` on `User` that calls `<Type>.create(context)` and
   registers the new ID in the appropriate container (Shape B or C
   above). For anonymous or shared-state apps without `User`, put
   creation and registration on the shared parent or front-door type
   chosen in the design instead.
5. **State shape (per type)**: Fields, types — lists, nested
   objects, primitives. Each gets `Field(tag=N)`. **Nested `Model`
   sub-objects** owned 1:1 by a parent state must be
   `Optional[X] = Field(tag=N, default=None)` and hydrated in the
   parent's factory `create` Writer (the gotcha "Nested `Model`
   fields can't take `default_factory` or `default`"); non-Optional
   `Model`-typed fields reject `default=` / `default_factory=`.
   Full rules + examples in
   [`python/references/api-state-shapes.md`](../../python/references/api-state-shapes.md)
   and `python/references/api-pydantic.md`.
6. **Operations**: Map to the right method type:
   - `Reader` — read-only queries.
   - `Writer` — single-state mutations.
   - `Transaction` — multi-state atomic operations (e.g. transfer
     between two accounts, or User creating an application-type
     instance).
   - `Workflow` — long-running control flows with loops, scheduling,
     and idempotency helpers.
7. **Auth**: Anonymous-only, public-read + authed-write, fully
   locked down, …? See `python/references/auth-*.md`.
8. **Identity**: Single default instance vs. multiple instances?
9. **Cross-state coordination**: Does any operation change several
   state instances? If they must change together or not at all, and
   the operation is quick, use a `Transaction`. A transaction locks
   every state it touches until it finishes, so a slow one (an
   external call, a long loop) blocks every other write to them:
   coordinate it in a `Workflow` instead, which updates each state in
   turn and is consistent in the end, not at every moment.
10. **Each front end's own items**, from the design section of its
    skill ([What Each Front End Adds](build-steps.md#what-each-front-end-adds)).

## What the Frontend Reads

The frontend subscribes to the objects it needs, through their own
readers. A page that lists people gets the IDs from the parent, and
each row reads its own `Person`. Design the methods around what each
state type is and does, not around what one page shows. The React side
is in
[`react-app-tsx.md`](../../frontend/references/react-app-tsx.md#a-list-of-state-objects).

**A method that returns everything a page needs in one call is an
optimization.** Do not put one in the first model. It is worth raising
when the page is slow to load, or when the user does not want to see
its parts load one after another:

1. First use a suspense boundary, which shows one loading state until
   all the parts are there. It changes only the frontend.
2. When that is still too slow, because the page needs several round
   trips to get everything, a reader on the backend can read the
   objects there and return them in one round trip.

The second has costs: the API now follows one page's layout, so
changing the page can mean changing the API, and when one object
changes, the whole response is computed and sent again. Tell the user
what is slow, what the method would gain and what it costs, and let
them decide.

## Writing the Design for a Human Reader

The design is read by a **human who has not read the skill files**.
They are judging the design — entities, collections, methods,
routes, auth — not verifying that you followed the skill. Write so
it stands on its own.

**Don't quote skill-internal terms** when presenting the design.
They mean nothing outside this skill:

- `Shape A` / `Shape B` / `Shape C` — name the actual data
  structure: `list[Sub]` of inline sub-records, `list[str]` of
  foreign state IDs, `OrderedMap` of foreign state IDs.
- "non-state `Model`" — say "a flat sub-record that lives and
  dies with the parent" or "no identity of its own", in domain
  terms.
- `Gotcha #N` and filenames like `state-collections.md` /
  `api-state-shapes.md` / `patterns-mcp-app-gotchas.md` — drop the
  citation; if the rule matters to the design, explain it inline.
- `factory=True`, `Field(tag=N)`, raw pydantic spellings — fine
  to mention briefly when the spelling itself is the design
  decision, but never as the explanation.

**For every design choice, give the what + the why.** The _what_
is the concrete data structure, method type, or route. The _why_
is a one-clause reason rooted in the user's domain ("grows
without bound, so we need pagination"; "no methods or auth of
its own, so it lives inline"; "logged-in users only, because the
document is per-account").

**Examples.**

Collection shape reasoning — BAD, uses skill-internal terms:

> `people_index_id: str` — ID of an OrderedMap actor that
> holds this user's Persons (Shape C from state-collections.md
> — unbounded; PRM is explicitly called out as a Shape C case).

Collection shape reasoning — GOOD:

> `people_index_id: str` — points to an OrderedMap that holds
> this user's Persons. An OrderedMap (rather than an inline
> list) because a PRM grows without bound and the UI will
> paginate / sort by recency.

Nested model reasoning — BAD, uses skill-internal terms:

> Relationship and Event are non-state Models — Shape A.

Nested model reasoning — GOOD:

> Relationship and Event live inline on Person as
> `list[Relationship]` / `list[Event]`. They don't get their
> own state actors because they have no lifecycle, methods, or
> auth independent of the Person they belong to.

**Escape hatch.** When the precise type name _is_ what the reader
needs to see ("I'm proposing `OrderedMap` here, not `list[str]`"),
name the type — but pair it with the plain-English reason in the
same sentence. The rule is "no bare jargon", not "no technical
terms".
