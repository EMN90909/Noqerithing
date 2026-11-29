// SPDX-License-Identifier: MIT OR Apache-2.0
const std = @import("std");
const NqonSlice = extern struct { ptr: [*]const u8, len: usize };
extern fn NqonSlice(input: [*]const u8, input_len: usize) NqonSlice;
extern fn noqeri_free(ptr: [*]const u8, len: usize) void;

pub fn callPorta(allocator: std.mem.Allocator, input: []const u8) ![]u8 {
    const result = NqonSlice(input.ptr, input.len);
    defer noqeri_free(result.ptr, result.len);
    if (result.len == 0) return &[_]u8{};
    return allocator.dupe(u8, result.ptr[0..result.len]);
}
