// SPDX-License-Identifier: MIT OR Apache-2.0
#[repr(C)]
pub struct NqonSlice { pub ptr: *const u8, pub len: usize }
extern "C" {
    fn NqonSlice(input: *const u8, input_len: usize) -> NqonSlice;
    fn noqeri_free(ptr: *const u8, len: usize);
}

pub fn call_porta(input: &[u8]) -> Vec<u8> {
    let result = unsafe { NqonSlice(input.as_ptr(), input.len()) };
    if result.len != 0 && result.ptr.is_null() { panic!("invalid Noqeri NQON slice") }
    let output = if result.len == 0 { Vec::new() } else { unsafe { std::slice::from_raw_parts(result.ptr, result.len).to_vec() } };
    unsafe { noqeri_free(result.ptr, result.len) };
    output
}
