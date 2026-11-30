// SPDX-License-Identifier: MIT OR Apache-2.0
// Keep the native call in a server action/route; never bundle koffi into the
// browser client component graph.
import { callPorta } from "../typescript/porta_bridge";

export async function runPortaServerAction(input: Uint8Array): Promise<Uint8Array> {
  return callPorta(input);
}
