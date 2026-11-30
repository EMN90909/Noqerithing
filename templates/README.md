# Porta bridge templates

These are deliberately thin ABI adapters. They do not interpret application
data and they do not fall back to the legacy runtime. A generated adapter must:

1. serialize a bounded request into NQON;
2. call `NqonSlice` in the Noqeri artifact;
3. copy the returned bytes before release;
4. release the returned allocation with `noqeri_free(ptr, len)` on every exit;
5. pass the copied bytes through the strict NQON decoder.

Use `porta_abi.h` as the shared declaration for C-compatible drivers. The
language templates cover Python (`ctypes`), TypeScript/JavaScript (`koffi`),
React actions, Go (`cgo`), Rust FFI, and Zig FFI.
