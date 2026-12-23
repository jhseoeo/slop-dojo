// 휠(zip)의 파일을 읽는다. 저장소에 있는 파일만 푼다.
import { inflateRawSync } from 'node:zlib'

export function* unzip(zip: Uint8Array): Generator<[name: string, data: Uint8Array]> {
  const b = Buffer.from(zip.buffer, zip.byteOffset, zip.length)
  const end = b.lastIndexOf('PK\x05\x06', undefined, 'latin1')
  let at = b.readUInt32LE(end + 16)
  for (let left = b.readUInt16LE(end + 10); left > 0; left--) {
    const [method, size, nameLength] = [b.readUInt16LE(at + 10), b.readUInt32LE(at + 20), b.readUInt16LE(at + 28)]
    const local = b.readUInt32LE(at + 42)
    const from = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28)
    const data = b.subarray(from, from + size)
    yield [b.toString('utf8', at + 46, at + 46 + nameLength), method === 0 ? data : inflateRawSync(data)]
    at += 46 + nameLength + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32)
  }
}
