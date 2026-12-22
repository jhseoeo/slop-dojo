import { Directory, File, type Inode } from '@bjorn3/browser_wasi_shim'

const BLOCK = 512

async function gunzip(gz: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([gz as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

function readString(buf: Uint8Array, start: number, end: number): string {
  let stop = start
  while (stop < end && buf[stop] !== 0) stop++
  return new TextDecoder().decode(buf.subarray(start, stop))
}

/** gzip된 ustar 아카이브에서 일반 파일만 꺼낸다. 이름 앞의 `./`는 제거한다. */
export async function untarGz(gz: Uint8Array): Promise<Map<string, Uint8Array>> {
  const tar = await gunzip(gz)
  const files = new Map<string, Uint8Array>()
  let offset = 0
  while (offset + BLOCK <= tar.length) {
    const header = tar.subarray(offset, offset + BLOCK)
    if (header.every(b => b === 0)) break
    const name = readString(header, 0, 100)
    const size = parseInt(readString(header, 124, 136).trim() || '0', 8)
    const type = String.fromCharCode(header[156] ?? 0)
    const prefix = readString(header, 345, 500)
    offset += BLOCK
    if (type === '0' || type === '\0') {
      let path = prefix ? `${prefix}/${name}` : name
      while (path.startsWith('./')) path = path.slice(2)
      files.set(path, tar.slice(offset, offset + size))
    }
    offset += Math.ceil(size / BLOCK) * BLOCK
  }
  return files
}

/** 상대 경로 → 내용 map을 `PreopenDirectory`에 넘길 수 있는 중첩 트리로 만든다. */
export function buildTree(files: Map<string, Uint8Array>): Map<string, Inode> {
  const root = new Map<string, Inode>()
  for (const [path, data] of files) {
    const parts = path.split('/').filter(Boolean)
    const fileName = parts.pop()
    if (!fileName) continue
    let dir = root
    for (const part of parts) {
      let next = dir.get(part)
      if (!(next instanceof Directory)) {
        next = new Directory(new Map())
        dir.set(part, next)
      }
      dir = (next as Directory).contents
    }
    dir.set(fileName, new File(data))
  }
  return root
}
