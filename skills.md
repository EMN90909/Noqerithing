# Noqerithing Porta skills for AI agents

Use this file when an agent is asked to migrate an existing project into
Noqeri. Porta is a controlled migration loop, not a source-to-source rename.
Preserve behavior first; improve architecture only after parity is proven.

## Supported source projects

`python`, `typescript`, `javascript`, `react`, `rust`, `golang`, `zig`, `html`,
`css`, `vue`, `nextjs`, `nodejs`, and `sveltekit`.
Normalize `javascript` to the TypeScript bridge policy, and normalize `react`
to TypeScript plus the React adapter. Normalize Next.js and SvelteKit as
full-stack profiles: browser/UI units and server/action units must be ported
separately. HTML/CSS/Vue are native-web document contracts, not native-library
FFI calls.

## Required agent loop

1. Inspect the repository. Identify application entry points, public functions,
   tests, I/O, clocks, randomness, HTTP/SMTP calls, database boundaries,
   generated code, and deployment commands. Do not edit until the inventory is
   recorded.
2. Run `node scripts/porta-agent.mjs analyze <project> --write` to inventory the
   whole project. It recognizes frontend, backend, and full-stack profiles and
   writes every discovered unit as `legacy` with `requires_agent_port=on`.
3. Run the bounded source analyzer over each candidate file. Record the source
   byte count, function/entry-point inventory, unsupported dynamic execution,
   unsafe, TODO, and hard-coded-answer findings. Analysis is evidence, not a
   claim that the file has been migrated.
4. Split the system into target units. A unit must have a stable ID, legacy
   source path, Noqeri target path, lifecycle state, kill switch, and recorded
   case count. Prefer one endpoint, job, command, or pure function per unit.
5. Run `porta analyze` and commit the resulting manifest as `porta.nqon`.
6. Run `porta record --from-tests`. Pin time and RNG for any test that uses
   them. Replace HTTP, SMTP, and external services with local stand-ins. Dump
   database state before and after a case when persistence is involved.
7. Port one unit at a time to Noqeri. Use explicit buffer capacities at the
   boundary. Keep unsafe blocks out of generated code; if an unsafe block is
   unavoidable, stop and report it for review.
8. Generate the bridge for the original language. It must serialize input to
   NQON, call `NqonSlice`, deserialize the output, and release the returned
   pointer with `noqeri_free(ptr, len)` even when decoding fails.
9. Run shadow traffic through the Noqeri front-door. Compare return values,
   thrown errors, stdout/stderr, effects, database snapshots, and pinned clock/
   seed values. A mismatch is a diff, not a warning.
10. Run `porta gate`. Do not call `enable` unless all recorded cases pass and
   all security counters are zero.
11. Promote a verified unit from `shadow` to `live` while leaving the kill
   switch available. Monitor fallback calls. Only `lift` after fallback is
   observed at zero.
12. Run `porta lift` only when every target unit is live and fallback calls are
   zero. Repeat until the legacy runtime is removed. Update the manifest and tests
    in the same change as every promotion.

## Non-negotiable verification gate

Enable is blocked unless all three conditions are true:

* 100% NQON differential parity: recorded cases equal, with zero diffs.
* Mini-Miri checked IR: zero borrow, bounds, and use-after-free violations.
* Static policy: zero unauthorized unsafe blocks, TODO stubs, and hard-coded
  test answers.

Never turn a failed check into a pass by deleting a fixture, lowering a test
threshold, weakening the decoder, or changing the legacy expected value.

## Completion standard

Porta is complete for a project only when every target unit has recorded
fixtures, a generated bridge, a passing differential gate, a passing Noqeri
checked-IR run, and an observed live period with zero fallback calls. A green
analyzer or a single smoke test is never sufficient.

## Bridge rules

* Python: `ctypes.CDLL`, `NqonSlice`, `try/finally`, `noqeri_free`.
* TypeScript/JavaScript: `koffi`, `try/finally`, `noqeri_free`.
* React: use the TypeScript bridge in an event/action boundary, never during
  render, and surface a typed error instead of silently falling back.
* Go: cgo declarations, `defer noqeri_free`, and copy returned bytes before the
  C allocation is released.
* Rust: `extern "C"` declarations, a bounded slice, and an RAII guard that
  releases the returned allocation.
* Zig: `@cImport`, bounded slices, and `defer noqeri_free`.

## MCP tool contract

Expose the same five operations over CLI and MCP: `analyze`, `record`,
`bridge`, `gate`, and `enable`. MCP handlers must call
`porta_mcp_dispatch`; they must not implement a second gate. Return structured
status and the gate reason. Never expose arbitrary shell execution as part of
Porta.

`lift` is a separate guarded lifecycle action. It requires a front-door handle,
all units live, and zero observed fallbacks; a manifest-only request must fail.

## Agent handoff format

At the end of a migration step report:

```text
unit: <stable-id>
state: legacy | shadow | live
recorded_cases: <n>
passed_cases: <n>
diffs: <n>
borrow_bounds_uaf: <b>/<b>/<u>
unsafe_todo_hardcoded: <u>/<t>/<h>
fallback_calls: <n>
next_action: <one concrete action>
```

If any value is unknown, write `unknown` and stop promotion. Do not claim a
production-ready migration from source inspection alone.
