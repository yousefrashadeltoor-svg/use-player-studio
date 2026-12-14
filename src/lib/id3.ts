/**
 * Minimal but complete ID3v2 reader/writer (v2.2 / v2.3 / v2.4) used to read
 * real tags + embedded covers from the user's audio files and to write valid
 * tags back when exporting an edited MP3.
 */

export interface AudioTags {
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  year?: string;
  track?: string;
  picture?: Blob;
}

function synchsafeToInt(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] & 0x7f) << 21) |
    ((bytes[offset + 1] & 0x7f) << 14) |
    ((bytes[offset + 2] & 0x7f) << 7) |
    (bytes[offset + 3] & 0x7f)
  );
}

function intToSynchsafe(value: number): Uint8Array {
  return new Uint8Array([
    (value >> 21) & 0x7f,
    (value >> 14) & 0x7f,
    (value >> 7) & 0x7f,
    value & 0x7f,
  ]);
}

function decodeText(data: Uint8Array, encoding: number): string {
  try {
    if (encoding === 0) {
      return new TextDecoder("iso-8859-1").decode(data).replace(/\0+$/, "");
    }
    if (encoding === 1) {
      let offset = 0;
      let little = true;
      if (data.length >= 2 && data[0] === 0xff && data[1] === 0xfe) {
        offset = 2;
        little = true;
      } else if (data.length >= 2 && data[0] === 0xfe && data[1] === 0xff) {
        offset = 2;
        little = false;
      }
      const body = data.subarray(offset);
      const decoder = new TextDecoder(little ? "utf-16le" : "utf-16be");
      return decoder.decode(body).replace(/\0+$/g, "").trim();
    }
    if (encoding === 2) {
      return new TextDecoder("utf-16be").decode(data).replace(/\0+$/g, "").trim();
    }
    return new TextDecoder("utf-8").decode(data).replace(/\0+$/g, "").trim();
  } catch {
    return "";
  }
}

function findTerminator(data: Uint8Array, from: number, encoding: number): number {
  if (encoding === 1 || encoding === 2) {
    for (let i = from; i + 1 < data.length; i += 2) {
      if (data[i] === 0 && data[i + 1] === 0) return i;
    }
    return data.length;
  }
  for (let i = from; i < data.length; i++) {
    if (data[i] === 0) return i;
  }
  return data.length;
}

export function hasId3(bytes: Uint8Array): boolean {
  return bytes.length > 10 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
}

export function parseId3(bytes: Uint8Array): AudioTags | null {
  if (!hasId3(bytes)) return null;
  const version = bytes[3];
  const size = synchsafeToInt(bytes, 6);
  const limit = Math.min(bytes.length, 10 + size);
  const tags: AudioTags = {};
  let offset = 10;

  const idLength = version === 2 ? 3 : 4;
  const frameHeader = version === 2 ? 6 : 10;

  while (offset + frameHeader < limit) {
    const idBytes = bytes.subarray(offset, offset + idLength);
    if (idBytes[0] === 0) break;
    const id = new TextDecoder("iso-8859-1").decode(idBytes);
    let frameSize: number;
    if (version === 2) {
      frameSize = (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5];
    } else if (version === 4) {
      frameSize = synchsafeToInt(bytes, offset + 4);
    } else {
      frameSize =
        ((bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7]) >>> 0;
    }
    const dataStart = offset + frameHeader;
    if (frameSize <= 0 || dataStart + frameSize > limit) break;
    const frame = bytes.subarray(dataStart, dataStart + frameSize);

    if (id === "APIC" && version !== 2) {
      const encoding = frame[0];
      let pos = 1;
      let mimeEnd = pos;
      while (mimeEnd < frame.length && frame[mimeEnd] !== 0) mimeEnd++;
      const mime = new TextDecoder("iso-8859-1").decode(frame.subarray(pos, mimeEnd)) || "image/jpeg";
      pos = mimeEnd + 1;
      pos += 1; // picture type
      const descEnd = findTerminator(frame, pos, encoding);
      pos = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
      const pictureBytes = frame.subarray(pos);
      if (pictureBytes.length > 64) {
        const copy = new Uint8Array(pictureBytes.length);
        copy.set(pictureBytes);
        tags.picture = new Blob([copy], { type: mime || "image/jpeg" });
      }
    } else if (id === "PIC" && version === 2) {
      const encoding = frame[0];
      const format = new TextDecoder("iso-8859-1").decode(frame.subarray(1, 4));
      let pos = 4 + 1;
      const descEnd = findTerminator(frame, pos, encoding);
      pos = descEnd + (encoding === 1 || encoding === 2 ? 2 : 1);
      const pictureBytes = frame.subarray(pos);
      if (pictureBytes.length > 64) {
        const copy = new Uint8Array(pictureBytes.length);
        copy.set(pictureBytes);
        tags.picture = new Blob([copy], { type: format.toLowerCase() === "png" ? "image/png" : "image/jpeg" });
      }
    } else if (id.startsWith("T")) {
      if (frame.length > 1) {
        const text = decodeText(frame.subarray(1), frame[0]);
        if (id === "TIT2" || id === "TT2") tags.title = text;
        else if (id === "TPE1" || id === "TP1") tags.artist = text;
        else if (id === "TALB" || id === "TAL") tags.album = text;
        else if (id === "TCON" || id === "TCO") tags.genre = text.replace(/^\((\d+)\)/, "");
        else if (id === "TYER" || id === "TDRC" || id === "TYE") tags.year = text.slice(0, 4);
        else if (id === "TRCK" || id === "TRK") tags.track = text;
      }
    }
    offset = dataStart + frameSize;
  }
  return tags;
}

function encodeTextFrame(id: string, value: string): Uint8Array {
  const encoder = new TextEncoder();
  const utf8 = encoder.encode(value);
  const payload = new Uint8Array(utf8.length + 1);
  payload[0] = 0x03; // UTF-8
  payload.set(utf8, 1);
  const total = 10 + payload.length;
  const frame = new Uint8Array(total);
  frame.set(new TextEncoder().encode(id).subarray(0, 4), 0);
  frame[4] = (payload.length >>> 24) & 0xff;
  frame[5] = (payload.length >>> 16) & 0xff;
  frame[6] = (payload.length >>> 8) & 0xff;
  frame[7] = payload.length & 0xff;
  // flags 8,9 = 0
  frame.set(payload, 10);
  return frame;
}

function encodeApicFrame(picture: { type: string; bytes: Uint8Array }): Uint8Array {
  const mime = new TextEncoder().encode(picture.type || "image/jpeg");
  const payload = new Uint8Array(1 + mime.length + 1 + 1 + 1 + picture.bytes.length);
  let p = 0;
  payload[p++] = 0x00; // latin1
  payload.set(mime, p);
  p += mime.length;
  payload[p++] = 0x00; // mime terminator
  payload[p++] = 0x03; // front cover
  payload[p++] = 0x00; // empty description terminator
  payload.set(picture.bytes, p);
  const frame = new Uint8Array(10 + payload.length);
  frame.set(new TextEncoder().encode("APIC"), 0);
  frame[4] = (payload.length >>> 24) & 0xff;
  frame[5] = (payload.length >>> 16) & 0xff;
  frame[6] = (payload.length >>> 8) & 0xff;
  frame[7] = payload.length & 0xff;
  frame.set(payload, 10);
  return frame;
}

/** Build a standard ID3v2.3 tag (UTF-8 text frames + optional cover). */
export function buildId3Tag(tags: AudioTags, picture?: { type: string; bytes: Uint8Array } | null): Uint8Array {
  const frames: Uint8Array[] = [];
  if (tags.title) frames.push(encodeTextFrame("TIT2", tags.title));
  if (tags.artist) frames.push(encodeTextFrame("TPE1", tags.artist));
  if (tags.album) frames.push(encodeTextFrame("TALB", tags.album));
  if (tags.genre) frames.push(encodeTextFrame("TCON", tags.genre));
  if (tags.year) frames.push(encodeTextFrame("TYER", tags.year.slice(0, 4)));
  if (tags.track) frames.push(encodeTextFrame("TRCK", tags.track));
  if (picture && picture.bytes.length > 0) frames.push(encodeApicFrame(picture));

  const bodySize = frames.reduce((acc, f) => acc + f.length, 0);
  const header = new Uint8Array(10);
  header.set(new TextEncoder().encode("ID3"), 0);
  header[3] = 0x03; // v2.3
  header[4] = 0x00;
  header[5] = 0x00;
  header.set(intToSynchsafe(bodySize), 6);

  const out = new Uint8Array(10 + bodySize);
  out.set(header, 0);
  let offset = 10;
  for (const frame of frames) {
    out.set(frame, offset);
    offset += frame.length;
  }
  return out;
}

/** Remove a leading ID3v2 header (keeps the audio stream intact). */
export function stripId3(bytes: Uint8Array): Uint8Array {
  if (!hasId3(bytes)) return bytes;
  const size = synchsafeToInt(bytes, 6);
  const flags = bytes[5];
  let start = 10 + size;
  if (flags & 0x10) start += 10; // footer present
  return bytes.subarray(Math.min(start, bytes.length));
}

export async function writeId3ToBlob(
  audio: Blob,
  tags: AudioTags,
  cover?: { type: string; bytes: Uint8Array } | null,
): Promise<Blob> {
  const buffer = new Uint8Array(await audio.arrayBuffer());
  const audioOnly = stripId3(buffer);
  const tag = buildId3Tag(tags, cover ?? null);
  const merged = new Uint8Array(tag.length + audioOnly.length);
  merged.set(tag, 0);
  merged.set(audioOnly, tag.length);
  return new Blob([merged], { type: audio.type || "audio/mpeg" });
}
