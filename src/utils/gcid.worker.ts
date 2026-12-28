import { sha1 } from '@noble/hashes/legacy.js'
import { bytesToHex } from '@noble/hashes/utils.js'
import { expose } from 'comlink'

function calculateBlockSize(size: number) {
  if (size <= (128 << 20)) return 256 << 10
  if (size <= (256 << 20)) return 512 << 10
  if (size <= (512 << 20)) return 1024 << 10
  return 2048 << 10
}

// PikPak GCID is the SHA-1 of the concatenated binary SHA-1 digests of each block.
export async function calculateGcid(file: File, progress: (ratio: number) => void) {
  const blockSize = calculateBlockSize(file.size)
  const chunkSize = 8 << 20 // A multiple of every block size.
  const gcid = sha1.create()
  for (let start = 0; start < file.size; start += chunkSize) {
    const chunk = new Uint8Array(await file.slice(start, start + chunkSize).arrayBuffer())
    for (let offset = 0; offset < chunk.length; offset += blockSize) {
      gcid.update(sha1(chunk.subarray(offset, offset + blockSize)))
    }
    await progress((start + chunk.length) / file.size)
  }
  return bytesToHex(gcid.digest()).toUpperCase()
}

expose(calculateGcid)
