// SDF evaluator for the procedural hand.
// Modes:
//   grid  <prims.bin> <out.raw>  : evaluate on a regular grid (header in prims.bin)
//   pts   <prims.bin> <pts.bin> <out.bin> : evaluate at N points (float32 xyz)
//   rays  <prims.bin> <rays.bin> <out.bin> : first hit distance along rays (origin xyz, dir xyz, tmax)
// Units: cm. Primitive record = 40 float32.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

#define REC 40
enum { T_ELLIPSOID = 1, T_CAPSULE = 2, T_RING = 3 };
enum { OP_UNION = 0, OP_SUB = 1 };

typedef struct {
  int nx, ny, nz; float ox, oy, oz, vs; int np;
  float *p;
} Scene;

static inline float smin(float a, float b, float k) {
  if (k <= 0.f) return a < b ? a : b;
  float h = fmaxf(k - fabsf(a - b), 0.f) / k;
  return fminf(a, b) - h * h * k * 0.25f;
}
static inline float smax(float a, float b, float k) { return -smin(-a, -b, k); }

static inline float ell(float x, float y, float z, float a, float b, float c) {
  float k0 = sqrtf((x/a)*(x/a) + (y/b)*(y/b) + (z/c)*(z/c));
  float k1 = sqrtf((x/(a*a))*(x/(a*a)) + (y/(b*b))*(y/(b*b)) + (z/(c*c))*(z/(c*c)));
  if (k1 < 1e-9f) return -fminf(a, fminf(b, c));
  return k0 * (k0 - 1.f) / k1;
}
static inline float ell2(float x, float z, float a, float c) {
  float k0 = sqrtf((x/a)*(x/a) + (z/c)*(z/c));
  float k1 = sqrtf((x/(a*a))*(x/(a*a)) + (z/(c*c))*(z/(c*c)));
  if (k1 < 1e-9f) return -fminf(a, c);
  return k0 * (k0 - 1.f) / k1;
}

// record layout: [0]=type [1]=op [2]=k [3..5]=bbmin [6..8]=bbmax then params
static float prim_sdf(const float *r, float px, float py, float pz) {
  int type = (int)r[0];
  if (type == T_ELLIPSOID) {
    // c(9..11) X(12..14) Y(15..17) Z(18..20) radii(21..23)
    float dx = px - r[9], dy = py - r[10], dz = pz - r[11];
    float lx = dx*r[12] + dy*r[13] + dz*r[14];
    float ly = dx*r[15] + dy*r[16] + dz*r[17];
    float lz = dx*r[18] + dy*r[19] + dz*r[20];
    return ell(lx, ly, lz, r[21], r[22], r[23]);
  } else if (type == T_CAPSULE) {
    // A(9..11) B(12..14) X(15..17) Z(18..20) wA wB hA hB (21..24) offA offB (25,26) capf(27)
    float ax = r[9], ay = r[10], az = r[11];
    float bx = r[12]-ax, by = r[13]-ay, bz = r[14]-az;
    float L = sqrtf(bx*bx + by*by + bz*bz);
    float Yx = bx/L, Yy = by/L, Yz = bz/L;
    float qx = px-ax, qy = py-ay, qz = pz-az;
    float t = (qx*Yx + qy*Yy + qz*Yz) / L;
    float tc = t < 0.f ? 0.f : (t > 1.f ? 1.f : t);
    float w = r[21] + (r[22]-r[21])*tc;
    float h = r[23] + (r[24]-r[23])*tc;
    float off = r[25] + (r[26]-r[25])*tc;
    float cx = ax + Yx*tc*L - r[18]*off, cy = ay + Yy*tc*L - r[19]*off, cz = az + Yz*tc*L - r[20]*off;
    float dx = px-cx, dy = py-cy, dz = pz-cz;
    float lx = dx*r[15] + dy*r[16] + dz*r[17];
    float ly = dx*Yx + dy*Yy + dz*Yz;
    float lz = dx*r[18] + dy*r[19] + dz*r[20];
    float cap = r[27] * fminf(w, h);
    if (t > 0.f && t < 1.f) return ell2(lx, lz, w, h);
    return ell(lx, ly, lz, w, cap, h);
  } else if (type == T_RING) {
    // groove ring: c(9..11) X(12..14) Y(15..17) Z(18..20) a(21) c(22) rg(23) zlim(24) side(25: -1 palmar,+1 dorsal) xlim(26)
    float dx = px - r[9], dy = py - r[10], dz = pz - r[11];
    float lx = dx*r[12] + dy*r[13] + dz*r[14];
    float ly = dx*r[15] + dy*r[16] + dz*r[17];
    float lz = dx*r[18] + dy*r[19] + dz*r[20];
    float side = r[25];
    float zn = lz / r[22];
    if (side * zn < r[24]) return 1e3f;          // only on the requested half
    if (fabsf(lx) > r[26] * r[21]) return 1e3f;   // limit lateral extent
    float e = ell2(lx, lz, r[21], r[22]);
    float d = sqrtf(e*e + ly*ly) - r[23];
    // fade the groove radius toward its lateral ends
    float fade = fabsf(lx) / (r[26]*r[21]);
    d += r[23] * fade * fade * 1.2f;
    return d;
  }
  return 1e3f;
}

static float scene_sdf(const Scene *s, float px, float py, float pz) {
  float d = 1e3f;
  for (int i = 0; i < s->np; i++) {
    const float *r = s->p + (size_t)i*REC;
    float k = r[2];
    if (px < r[3]-k || py < r[4]-k || pz < r[5]-k || px > r[6]+k || py > r[7]+k || pz > r[8]+k) continue;
    float v = prim_sdf(r, px, py, pz);
    if ((int)r[1] == OP_UNION) d = smin(d, v, k); else d = smax(d, -v, k);
  }
  return d;
}

static int load_scene(const char *fn, Scene *s) {
  FILE *f = fopen(fn, "rb"); if (!f) { perror(fn); return 0; }
  int hdr[3]; float o[4];
  if (fread(hdr, 4, 3, f) != 3 || fread(o, 4, 4, f) != 4 || fread(&s->np, 4, 1, f) != 1) { fclose(f); return 0; }
  s->nx = hdr[0]; s->ny = hdr[1]; s->nz = hdr[2]; s->ox = o[0]; s->oy = o[1]; s->oz = o[2]; s->vs = o[3];
  s->p = (float*)malloc((size_t)s->np * REC * 4);
  if (fread(s->p, 4, (size_t)s->np*REC, f) != (size_t)s->np*REC) { fclose(f); return 0; }
  fclose(f); return 1;
}

int main(int argc, char **argv) {
  if (argc < 4) { fprintf(stderr, "usage\n"); return 1; }
  Scene s; if (!load_scene(argv[2], &s)) return 1;
  if (!strcmp(argv[1], "grid")) {
    size_t n = (size_t)s.nx * s.ny * s.nz;
    float *g = (float*)malloc(n * 4);
    for (size_t i = 0; i < n; i++) g[i] = 1e3f;
    // primitive-major evaluation inside each primitive's bbox (order preserved)
    for (int pi = 0; pi < s.np; pi++) {
      const float *r = s.p + (size_t)pi*REC; float k = r[2];
      int i0 = (int)floorf((r[3]-k-s.ox)/s.vs), i1 = (int)ceilf((r[6]+k-s.ox)/s.vs);
      int j0 = (int)floorf((r[4]-k-s.oy)/s.vs), j1 = (int)ceilf((r[7]+k-s.oy)/s.vs);
      int k0 = (int)floorf((r[5]-k-s.oz)/s.vs), k1 = (int)ceilf((r[8]+k-s.oz)/s.vs);
      if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0; if (k0 < 0) k0 = 0;
      if (i1 > s.nx-1) i1 = s.nx-1; if (j1 > s.ny-1) j1 = s.ny-1; if (k1 > s.nz-1) k1 = s.nz-1;
      int op = (int)r[1];
      for (int i = i0; i <= i1; i++) {
        float px = s.ox + i*s.vs;
        for (int j = j0; j <= j1; j++) {
          float py = s.oy + j*s.vs;
          size_t base = ((size_t)i*s.ny + j)*s.nz;
          for (int kk = k0; kk <= k1; kk++) {
            float pz = s.oz + kk*s.vs;
            float v = prim_sdf(r, px, py, pz);
            float *dst = g + base + kk;
            if (op == OP_UNION) *dst = smin(*dst, v, k); else *dst = smax(*dst, -v, k);
          }
        }
      }
    }
    FILE *f = fopen(argv[3], "wb"); fwrite(g, 4, n, f); fclose(f);
    return 0;
  } else if (!strcmp(argv[1], "pts") && argc >= 5) {
    FILE *f = fopen(argv[3], "rb"); fseek(f, 0, SEEK_END); long sz = ftell(f); fseek(f, 0, SEEK_SET);
    size_t n = sz / 12; float *pt = (float*)malloc(sz); fread(pt, 4, n*3, f); fclose(f);
    float *out = (float*)malloc(n*4);
    for (size_t i = 0; i < n; i++) out[i] = scene_sdf(&s, pt[3*i], pt[3*i+1], pt[3*i+2]);
    f = fopen(argv[4], "wb"); fwrite(out, 4, n, f); fclose(f); return 0;
  } else if (!strcmp(argv[1], "rays") && argc >= 5) {
    FILE *f = fopen(argv[3], "rb"); fseek(f, 0, SEEK_END); long sz = ftell(f); fseek(f, 0, SEEK_SET);
    size_t n = sz / 28; float *ry = (float*)malloc(sz); fread(ry, 4, n*7, f); fclose(f);
    float *out = (float*)malloc(n*4);
    for (size_t i = 0; i < n; i++) {
      const float *R = ry + 7*i; float tmax = R[6], step = 0.004f, t = 0.f;
      float prev = scene_sdf(&s, R[0], R[1], R[2]); float hit = -1.f;
      for (t = step; t <= tmax; t += step) {
        float v = scene_sdf(&s, R[0]+R[3]*t, R[1]+R[4]*t, R[2]+R[5]*t);
        if (prev > 0.f && v <= 0.f) {
          float a = t - step, b = t;
          for (int it = 0; it < 30; it++) { float m = 0.5f*(a+b); float vm = scene_sdf(&s, R[0]+R[3]*m, R[1]+R[4]*m, R[2]+R[5]*m); if (vm > 0.f) a = m; else b = m; }
          hit = 0.5f*(a+b); break;
        }
        prev = v;
      }
      out[i] = hit;
    }
    f = fopen(argv[4], "wb"); fwrite(out, 4, n, f); fclose(f); return 0;
  }
  fprintf(stderr, "bad mode\n"); return 1;
}
