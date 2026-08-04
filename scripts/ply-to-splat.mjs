/**
 * 将标准 3DGS PLY（x/y/z, rot_0..3, scale_0..2, opacity, f_dc_0..2）
 * 转换为 antimatter15 原生 .splat 格式（每点 32 字节，无文件头）。
 *
 * antimatter15 .splat 32 字节布局（little-endian，drei 解析逻辑）：
 *   字节  0-11  position : 3 × float32
 *   字节 12-23  scale    : 3 × float32（exp 后的线性缩放）
 *   字节 24-27  rgba     : 4 × uint8（颜色由 SH DC 还原，opacity sigmoid）
 *   字节 28-31  quat     : 4 × uint8（四元数，量化到 [-1,1] → [0,255]）
 *
 * 注：drei 解析时对 quat 的映射为：
 *   quat = (-(q[1]-128)/128, (q[2]-128)/128, (q[3]-128)/128, -(q[0]-128)/128).invert()
 *   等价于把存储的 uchar 视作 "128 居中的有符号值"，对应 w/x/y/z 重排并取反。
 *   这里存储时做对应逆映射，使还原后的旋转等于 PLY 原始四元数。
 *
 * 用法：node scripts/ply-to-splat.mjs <input.ply> <output.splat>
 */
import { open, writeFile } from 'node:fs/promises'
import { argv, exit } from 'node:process'

// SH 第 0 阶（DC）系数转线性颜色的常数
const SH_C0 = 0.28209469107345374

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

function main() {
  const [inPath, outPath] = argv.slice(2)
  if (!inPath || !outPath) {
    console.error('用法：node scripts/ply-to-splat.mjs <input.ply> <output.splat>')
    exit(1)
  }
  convert(inPath, outPath).catch((e) => {
    console.error(e)
    exit(1)
  })
}

/**
 * PLY 四元数 (qw=q0, qx=q1, qy=q2, qz=q3) → antimatter15 存储的 4 个 uchar。
 * drei 还原：stored_u = [a,b,c,d]; quat = (-(b-128)/128, (c-128)/128, (d-128)/128, -(a-128)/128).invert()
 * 设还原后的 quat 分量为 (Qx,Qy,Qz,Qw)。令 u(j)=(stored-128)/128 ∈ [-1,1]：
 *   还原前 = ( -u(b), u(c), u(d), -u(a) )  即 [qx'=-u(b), qy'=u(c), qz'=u(d), qw'=-u(a)]
 *   quat = Quat(qx',qy',qz',qw').invert() = 共轭（单位四元数）
 * 要使最终 quat == (Qx,Qy,Qz,Qw)，则共轭前 = (Qx,-Qy,-Qz,-Qw)（共轭）。
 *   即 -u(b)=Qx, u(c)=-Qy, u(d)=-Qz, -u(a)=-Qw → u(a)=Qw
 *   → stored_a = 128+128*Qw, stored_b = 128-128*Qx, stored_c = 128-128*Qy, stored_d = 128-128*Qz
 */
function quatToBytes(qw, qx, qy, qz) {
  return [
    Math.round(clamp(128 + 128 * qw, 0, 255)),
    Math.round(clamp(128 - 128 * qx, 0, 255)),
    Math.round(clamp(128 - 128 * qy, 0, 255)),
    Math.round(clamp(128 - 128 * qz, 0, 255)),
  ]
}

async function convert(inPath, outPath) {
  const fh = await open(inPath, 'r')
  // 1. 读取并解析 PLY 文本头（到 end_header\n）
  const headerBytes = []
  const one = Buffer.alloc(1)
  while (true) {
    const { bytesRead } = await fh.read(one, 0, 1, null)
    if (bytesRead === 0) throw new Error('未找到 end_header')
    headerBytes.push(one[0])
    const tail = Buffer.from(headerBytes.slice(-12)).toString('latin1')
    if (tail.endsWith('end_header\n')) break
  }
  const headerStr = Buffer.from(headerBytes).toString('latin1')
  const vertexCount = parseInt(/element vertex\s+(\d+)/.exec(headerStr)[1], 10)
  const props = [...headerStr.matchAll(/property (float|uchar)\s+(\S+)/g)].map((m) => m[1])
  console.log(`PLY 顶点数：${vertexCount}，属性数：${props.length}`)

  // 2. 流式读取二进制体（标准 3DGS：14 float = 56 字节/点）
  const stride = props.length * 4
  if (stride !== 56) {
    console.warn(`警告：属性步长 ${stride} 字节，非标准 56，仍按 float 逐属性读取`)
  }
  const body = Buffer.allocUnsafeSlow(vertexCount * stride)
  await fh.read(body, 0, body.length, headerBytes.length)
  await fh.close()

  // PLY 属性顺序：x,y,z, rot0..3, scale0..2, opacity, f_dc0..2（索引）
  // 字节偏移：  0:4:8  12:16:20:24  28:32:36  40  44:48:52
  // 3. 写出 .splat（32 字节/点）
  const out = Buffer.alloc(vertexCount * 32)
  for (let i = 0; i < vertexCount; i++) {
    const s = i * stride // src offset
    const d = i * 32 // dst offset
    const px = body.readFloatLE(s + 0)
    const py = body.readFloatLE(s + 4)
    const pz = body.readFloatLE(s + 8)

    // scale：log-space → exp
    const sx = Math.exp(body.readFloatLE(s + 28))
    const sy = Math.exp(body.readFloatLE(s + 32))
    const sz = Math.exp(body.readFloatLE(s + 36))

    // opacity：logit → sigmoid
    const op = body.readFloatLE(s + 40)
    const alpha = clamp(1 / (1 + Math.exp(-op)), 0, 1)

    // color：SH DC → 线性 RGB（+0.5 偏移）
    const dc0 = body.readFloatLE(s + 44)
    const dc1 = body.readFloatLE(s + 48)
    const dc2 = body.readFloatLE(s + 52)
    const r = clamp(0.5 + SH_C0 * dc0, 0, 1)
    const g = clamp(0.5 + SH_C0 * dc1, 0, 1)
    const b = clamp(0.5 + SH_C0 * dc2, 0, 1)

    // quaternion：PLY rot_0..3（w,x,y,z）
    const qw = body.readFloatLE(s + 12)
    const qx = body.readFloatLE(s + 16)
    const qy = body.readFloatLE(s + 20)
    const qz = body.readFloatLE(s + 24)
    const [qa, qb, qc, qd] = quatToBytes(qw, qx, qy, qz)

    // 写出 32 字节
    out.writeFloatLE(px, d + 0)
    out.writeFloatLE(py, d + 4)
    out.writeFloatLE(pz, d + 8)
    out.writeFloatLE(sx, d + 12)
    out.writeFloatLE(sy, d + 16)
    out.writeFloatLE(sz, d + 20)
    out[d + 24] = Math.round(r * 255)
    out[d + 25] = Math.round(g * 255)
    out[d + 26] = Math.round(b * 255)
    out[d + 27] = Math.round(alpha * 255)
    out[d + 28] = qa
    out[d + 29] = qb
    out[d + 30] = qc
    out[d + 31] = qd
  }

  await writeFile(outPath, out)
  console.log(`已写出 ${outPath}（${vertexCount} 点，${out.length} 字节 ≈ ${(out.length / 1048576).toFixed(1)} MB）`)
}

main()
