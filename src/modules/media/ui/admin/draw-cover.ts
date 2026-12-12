import { siteAssets } from "@/shared/config/assets";
import type { CoverPlan, coverScenes } from "@/modules/media/domain/cover";
export type Scene = (typeof coverScenes)[number] | "custom";
export async function drawCover(
  scene: Scene,
  palette: CoverPlan["palette"],
  flip: boolean,
  seed: number,
  plan?: CoverPlan,
) {
  const cli = scene === "terminal" || scene === "sailboat";
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const canvas = document.createElement("canvas"),
    W = (canvas.width = 1560),
    H = (canvas.height = 780),
    c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.scale(3, 3);
  c.lineJoin = c.lineCap = "round";
  const ink = "#504c42",
    paper = "#fff9e9",
    gold = "#ef9657",
    sage = "#8dada3";
  function mark(
    path: string,
    fill: string | null = null,
    stroke: string | null = ink,
    width = 1.55,
  ) {
    const s = new Path2D(path);
    if (fill) {
      c.fillStyle = fill;
      c.fill(s);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke(s);
      c.save();
      c.translate(rand() * 1.8 - 0.9, rand() * 1.8 - 0.9);
      c.lineWidth = 0.75;
      c.globalAlpha *= 0.48;
      c.stroke(s);
      c.restore();
    }
  }
  const line = (d: string, color = ink, w = 1.2) => mark(d, null, color, w);
  function oval(x: number, y: number, a: number, b: number, color: string) {
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  const dot = (x: number, y: number, r: number, col: string) =>
    oval(x, y, r, r, col);
  function at(x: number, y: number, k: number, rot: number, fn: () => void) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.scale(k, k);
    fn();
    c.restore();
  }
  const bird = (x: number, y: number, s: number) =>
    at(x, y, s, -0.15, () => line("M-11 -4Q-2 -3 0 2 Q4 -4 12 -3", ink, 1.55));
  const cloud = (x: number, y: number, s: number) =>
    at(x, y, s, 0, () => {
      mark(
        "M0 0q6 -6 18 -5 q6 -18 21 -11 q9 -1 12 10 q12 -4 18 3 l14 2",
        "#fffdf2b0",
        "#97857592",
        1.1,
      );
      line("M6 2h31m5 0 12 0", "#99826677", 0.8);
    });
  const sparkle = (x: number, y: number, k: number) =>
    at(x, y, k, 0.13, () =>
      mark(
        "M0 -8 Q1 -1 7 0Q1 1 0 8 Q-1 1 -7 0Q-1 -1 0 -8Z",
        "#ffce77",
        "#bd763f",
        1.05,
      ),
    );
  function shrub(x: number, y: number, k: number, dir = 1) {
    at(x, y, k, 0, () => {
      c.scale(dir, 1);
      line("M0 0Q-5 -22 -25 -47", "#637869", 1.4);
      for (let i = 0; i < 7; i++)
        at(
          -i * 2 - 1,
          -i * 5 - 4,
          0.86 - i * 0.04,
          i % 2 ? -0.75 : 0.87,
          () => {
            mark(
              "M0 0Q-10 -11 -2 -23Q10 -14 0 0Z",
              i % 2 ? "#9eb9a1" : "#cad4a3",
              "#68735e",
              1.2,
            );
            line("M0 0L-1 -13", "#77846d", 0.9);
          },
        );
      mark(
        "M-22 -42Q-37 -43 -35 -57Q-21 -53 -22 -42Z",
        "#8eac99",
        "#647265",
        1.1,
      );
    });
  }
  c.save();
  if (flip) {
    c.translate(520, 0);
    c.scale(-1, 1);
  }
  c.save();
  for (let i = 0; i < 50; i++) {
    let y = 49 + i * 3.2,
      span = 211 * Math.sqrt(Math.max(0, 1 - ((y - 144) / 104) ** 2));
    c.globalAlpha = 0.053;
    line(
      "M" +
        (266 - span + rand() * 22) +
        " " +
        y +
        "q" +
        span +
        " -19 " +
        span * 1.91 +
        " -8",
      { lagoon: "#74b3b7", sunset: "#f9af6b", lilac: "#a993ce" }[palette],
      12 + rand() * 17,
    );
  }
  c.restore();
  const sx = cli ? 117 : 388,
    sy = cli ? 93 : 82;
  dot(sx, sy, 33, cli ? "#ffca80" : "#ffb36d");
  for (let i = 0; i < 8; i++)
    at(sx, sy, 1, (i * Math.PI) / 4 + 0.2, () =>
      line("M37 1l7 -1", "#e7a159", 1.3),
    );
  cloud(cli ? 57 : 323, 96, 0.87);
  cloud(cli ? 270 : 78, 67, 1.06);
  bird(cli ? 348 : 183, 40, 0.87);
  bird(cli ? 368 : 203, 28, 0.6);
  bird(cli ? 324 : 161, 29, 0.48);
  mark(
    "M26 160 Q51 151 66 149L96 131 114 136 139 119 169 143 226 125 327 142 357 124 370 130 398 113 430 136 450 140 492 159",
    cli ? "#b9cfca" : "#c5d3bd",
    "#7e918380",
    1.15,
  );
  mark(
    "M33 162q43 -2 64 -13l35 -11 37 14 170 -12 21 9 43 -19 22 8 23 11 31 8",
    cli ? "#93b4a9" : "#a8bfaa",
    null,
  );
  for (let i = 0; i < 52; i++) {
    let y = 163 + rand() * 35,
      x = 42 + rand() * 430;
    line(
      "M" + x + " " + y + "l" + (rand() * 28 + 3) + " -1",
      i % 4 ? "#70a5aa69" : "#c7ad7b8a",
      1.4,
    );
  }
  line("M32 161 Q181 158 488 160", "#80999abb", 1);
  const lighthouse = () => {
    mark("M-11 0L-5 -45L5 -45L12 0Z", paper);
    mark("M-7 -32L7 -32 9 -21 -8 -21Z", gold);
    mark("M-8 -45L-8 -56H9V-45Z", "#ffeac3");
    mark("M-12 -56L0 -65 12 -56Z", "#db8459");
    line("M0 -65v-6 M-12 -44h25M0 -56v10 M-3 -1v-9h6v9");
    mark("M-34 4L-19 -3 -10 -3 2 -6 16 -3 31 3Z", "#8da899");
  };
  const sailboat = () => {
    mark("M0 -43L-22 -7H0Z", paper);
    mark("M4 -34L18 -7H4Z", "#f7d5a2");
    mark("M-26 -4H24L18 3H-19Z", "#bd7856");
    line("M0 -47V-5");
    mark("M1 -47l11 3 -11 4Z", gold);
  };
  if (cli) at(103, 155, 0.85, 0, lighthouse);
  else at(55, 166, 0.68, 0, sailboat);
  oval(258, 219, 197, 10, "#ac8e6347");
  for (let i = 0; i < 43; i++) {
    const x = 43 + rand() * 390;
    line(
      "M" + x + " " + (209 + rand() * 26) + "l" + (rand() * 53 + 7) + " -1",
      "#a17f5a66",
      0.7 + rand(),
    );
  }
  line("M31 217Q207 214 486 217M49 221h68M410 221l55 -1", "#87705cd0");
  c.restore();
  if (scene === "custom" && plan) {
    for (const path of plan.paths)
      mark(path.d, path.fill === "none" ? null : path.fill, path.stroke, 1.8);
    shrub(81, 215, 1);
    shrub(430, 215, 0.9, -1);
  } else if (scene === "lighthouse" || scene === "sailboat") {
    at(
      260,
      211,
      scene === "lighthouse" ? 2.65 : 3.9,
      0,
      scene === "lighthouse" ? lighthouse : sailboat,
    );
    shrub(120, 215, 1.34);
    shrub(385, 215, 1.1, -1);
    sparkle(170, 80, 1);
    sparkle(330, 50, 1.2);
  } else if (scene === "editor") {
    const img = new Image();
    img.src = siteAssets.heroOtterStill;
    await img.decode();
    c.drawImage(img, 300, 94, 125, 125);
    at(127, 57, 1, -0.026, () => {
      mark("M0 9Q0 1 9 0L202 1Q211 2 211 10L206 140H6Z", "#918f83", ink, 2);
      mark("M3 9Q3 3 10 3L200 3Q207 3 207 10L203 139H8Z", "#e8decb");
      mark("M11 12L199 11 196 130 15 130Z", "#39494a", ink, 1.8);
      dot(106, 7, 1.5, ink);
      line("M12 28L198 27M53 29l1 99M150 30l-1 97", "#778682", 1);
      [gold, "#f1d28d", sage].forEach((col, i) =>
        dot(21 + i * 8, 20, 2.2, col),
      );
      for (let i = 0; i < 7; i++) {
        let y = 38 + 9 * i;
        line(
          "M22 " + y + "h3m4 0h" + (i % 3 === 0 ? 12 : 17),
          i % 3 === 0 ? "#ffce8c" : "#a4b8aa",
          2,
        );
      }
      for (let i = 0; i < 11; i++) {
        let x = 63 + [0, 0, 8, 16, 16, 24, 16, 8, 0, 0, 8][i],
          y = 39 + 7.7 * i;
        for (const col of ["#e9ac81", "#b1d8cc", "#e8dfbd"]) {
          let len = 6 + rand() * 21;
          if (x + len > 145) break;
          line("M" + x + " " + y + "h" + len, col, 2.3);
          x += len + 5;
        }
      }
      mark("M157 38l32 -1 -1 18 -30 1Z", "#57706a", null);
      line(
        "M162 43h10 m-10 6h20M159 70h24m-24 6h19m-19 6h28m-28 7h12",
        "#d8dfcb",
        2,
      );
      at(173, 107, 0.94, 0, () =>
        line(
          "M0 -11Q1 -1 11 0Q1 2 0 11Q-1 2 -11 0Q-1 -1 0 -11Z",
          "#eec188",
          1.8,
        ),
      );
      mark(
        "M7 138L206 138 231 160 230 165Q225 170 215 169L-11 168Q-21 167 -20 159Z",
        "#aaa394",
        ink,
        1.8,
      );
      mark("M7 137L206 137 231 160 -20 159Z", "#efe8d9", ink, 1.5);
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 15; i++)
          line(
            "M" + (13 + i * 12.6 - r * 3) + " " + (142 + 3.5 * r) + "h9",
            "#77776d",
            2,
          );
      line("M79 157l3 -5h46l3 5zM85 162h39", "#797467");
    });
    at(96, 213, 1, 0.05, () => {
      mark(
        "M-15 -34Q-35 -40 -33 -23Q-32 -12 -17 -10L-18 -16Q-29 -17 -27 -27Q-26 -31 -15 -28Z",
        paper,
      );
      mark(
        "M-21 -38Q1 -43 22 -38L18 -5Q16 4 -14 0 Q-20 -4 -21 -38Z",
        "#d97d50",
      );
      oval(0, -38, 21, 4.8, paper);
      oval(0, -37, 17, 3, "#75503e");
      line("M-15 -30L-13 -14", "#f8edd8", 2.4);
      line("M-5 -48q-9 -6 0 -14t0 -13m10 24q-4 -6 2 -11", "#92705e99", 1.2);
      mark("M-5 -19Q-10 -29 -1 -26Q6 -32 6 -24L0 -15Z", "#fff1d0", null);
    });
    shrub(435, 212, 1.05, -1);
    shrub(63, 215, 0.65);
    sparkle(114, 94, 1.1);
    sparkle(420, 68, 0.84);
  } else {
    line(
      "M291 189C376 150 408 203 365 207S324 188 368 193Q417 198 425 215",
      "#555445",
      2.6,
    );
    at(157, 51, 1, -0.034, () => {
      mark("M28 129L173 129 172 153 157 161 17 159 15 151Z", "#948975");
      mark("M16 135H160L157 160 17 159Z", "#dfd1b8");
      mark(
        "M9 2Q11 -2 28 -2L172 0Q200 1 201 15L197 111Q196 128 171 139L15 138Z",
        "#c1b299",
        ink,
        2,
      );
      mark(
        "M10 2Q89 -1 165 5Q178 6 178 18L174 126Q171 142 156 140L12 138Q1 137 1 124L0 16Q0 4 10 2Z",
        "#f1e3c7",
        ink,
        2,
      );
      mark(
        "M18 12Q90 9 158 15Q168 16 166 31L164 96Q164 111 150 111L24 110Q11 109 11 95L10 27Q10 15 18 12Z",
        "#a5967f",
      );
      mark(
        "M26 18Q91 14 150 20Q161 21 161 35L158 91Q158 105 145 105L29 104Q16 103 16 92L15 34Q14 20 26 18Z",
        "#354847",
        ink,
        2,
      );
      line("M22 57L22 33Q22 24 34 24L90 23", "#66847c", 2);
      for (let y = 30; y < 99; y += 3)
        line("M21 " + y + "h134", "#a8e5c612", 0.85);
      line("M47 43l23 17 -23 17 M82 77l27 0", "#bfdcb1", 5);
      mark("M116 53L126 53 126 79H116Z", "#f8ba7d", null);
      for (let i = 0; i < 6; i++)
        line("M" + (182 + i * 2.6) + " 36l-1 41", "#736958", 1.1);
      line(
        "M102 124l48 1M23 145v8m6 -8v8m6 -8v8m6 -8v8m6 -8v8m6 -8v8m6 -8v8",
        "#76685a",
        2.5,
      );
      dot(20, 123, 3.4, gold);
      dot(31, 123, 2.5, sage);
      line("M7 18q0 -11 12 -10l32 -1M8 40l1 44", "#fff9eb", 2);
      mark("M115 -3l29 -4 3 15 -30 3Z", "#efbb7ea8", null);
    });
    at(134, 202, 1, 0.018, () => {
      mark("M19 0L188 0 211 19 211 26 -4 26 -5 19Z", "#beae93");
      mark("M19 0L188 0 211 19 -5 19Z", "#eee4d1");
      for (let i = 0; i < 13; i++)
        for (let j = 0; j < 3; j++)
          line(
            "M" + (21 + 12.6 * i - 3 * j) + " " + (4.5 + j * 4.5) + "h9",
            i === 12 ? "#cb7753" : "#918775",
            2.6,
          );
    });
    at(396, 210, 0.95, -0.04, () => {
      for (let i = 0; i < 3; i++)
        at([0, -5, 2][i], -i * 13, 1, [0, 0.04, -0.03][i], () => {
          mark("M-35 2Q-44 -4 -37 -11H35V1Z", [sage, "#e1a363", "#cb775c"][i]);
          mark("M-22 -8H35L34 -1 -23 -1Z", paper, ink, 1);
          line("M-30 -8v6", "#ffe8a9", 2);
        });
      shrub(-3, -45, 1.21);
      shrub(3, -51, 0.91, -1);
      mark("M-18 -67H19L14 -39Q-1 -37 -12 -39Z", "#d89267");
      mark("M-21 -70H22L20 -63H-20Z", "#f2ad7b");
      line("M-12 -60l3 14", "#f6c99f", 2);
    });
    shrub(84, 217, 0.85);
    shrub(93, 217, 0.65, -1);
    c.setLineDash([3, 5]);
    line("M351 87C385 85 402 57 384 56S376 96 423 54", "#a06742", 1.4);
    c.setLineDash([]);
    at(425, 50, 1.2, -0.16, () => {
      mark("M-16 -7L29 -14 5 13 1 2Z", "#f3a165");
      mark("M1 2L29 -14 -3 8 -4 0Z", "#faddaa");
    });
    sparkle(148, 67, 0.75);
    sparkle(376, 118, 1.1);
  }
  // Paper grain and slight graphite displacement, applied once per preview.
  const img = c.getImageData(0, 0, W, H),
    dest = c.createImageData(W, H),
    p = img.data,
    d = dest.data;
  const grid = Float32Array.from({ length: W * H }, () => rand() - 0.5);
  function noise(x: number, y: number, s: number) {
    let u = x / s,
      v = y / s,
      a = Math.floor(u),
      b = Math.floor(v),
      m = u - a,
      n = v - b,
      i = a + b * W;
    return (
      (grid[i] * (1 - m) + grid[i + 1] * m) * (1 - n) +
      (grid[i + W] * (1 - m) + grid[i + W + 1] * m) * n
    );
  }
  for (let y = 4; y < H - 4; y++)
    for (let x = 4; x < W - 4; x++) {
      const i = (y * W + x) * 4,
        dx = noise(x, y, 13) * 2.4 + noise(x, y, 5) * 1.6 + (rand() - 0.5) * 2,
        dy = noise(y, x, 15) * 2.5 + noise(y, x, 6) * 1.6 + (rand() - 0.5) * 2;
      const j = i + 4 * (Math.round(dx) + W * Math.round(dy)),
        grain =
          (rand() - 0.5) * 34 + noise(x, y, 5) * 24 + noise(x, y, 23) * 16;
      for (let k = 0; k < 3; k++) d[i + k] = p[j + k] + grain;
      d[i + 3] = Math.round(p[j + 3] / 12) * 12;
    }
  c.putImageData(dest, 0, 0);
  return canvas;
}
