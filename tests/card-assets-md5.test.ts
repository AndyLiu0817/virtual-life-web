import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const manifest = `art/battle-cards/allheal.webp f405e0029ea59e971b98089e8ece9c37
art/battle-cards/berserk.webp fc315d0c1141453059b7b36f6b806e67
art/battle-cards/blaze.webp 4a80fec1bb4b6817783540cd50ba5b2f
art/battle-cards/charge.webp e32acb3c4a73b67da14b4e38e43f3333
art/battle-cards/combo.webp 2541bbfe63c9d12e1b0904852d6900f0
art/battle-cards/critical.webp d1afcf855d81e1e8b44d0c103edaba96
art/battle-cards/dodge.webp 0a6a4a41d37099c1efdfb24a7c841fb5
art/battle-cards/drain.webp eddc222fd7a2c37d6d15a9e8420ff4dd
art/battle-cards/earthward.webp 8bc75dfe1a8b378f778f46c33927a20a
art/battle-cards/escape.webp 942a613f8a80b7d7b53bbf01d2e151cb
art/battle-cards/firstaid.webp 75af08902dfc3563cc1eb3c7cea5ce64
art/battle-cards/fullmoon.webp 04e15c8d6a378cb0c66162a4fa76dfd2
art/battle-cards/galestep.webp 7cd1abf9302046310b8316f9860f4b63
art/battle-cards/initiative.webp 7699a4fea4f4ec6a491625582f94bad8
art/battle-cards/judgment.webp f5821c58ae556f23231a5432072fc1e9
art/battle-cards/paralyze.webp e49e128bfca9eefb6b7ea20572e8f8b7
art/battle-cards/power.webp 12cdc3ccbc070e07b39aba4dee6ede35
art/battle-cards/resonance.webp a210a962c70b0b3a7e6e933f63fbdc53
art/battle-cards/rockskin.webp 8bd421d101f4dae5c8a374b1a1709896
art/battle-cards/scan.webp 3bcbd9262803b45a7effc3879c70fe85
art/battle-cards/scorch.webp 48c4dc93936e53865f730d3bd6ad5cd0
art/battle-cards/seal.webp 2d72c662cc9e8aade4e95174d6a0501c
art/battle-cards/spark.webp ee10ac723b845e8b44e9140648d8bf0d
art/battle-cards/spring.webp dd5c3da77297c3ed1acf61af5f93e8d6
art/battle-cards/swap.webp 7ab3b4b0178d385eff77bf87df702c3d
art/battle-cards/thunderrush.webp 3e862b8749afe0f870ab01e95eb107d0
art/battle-cards/tideguard.webp ee77336f60ec59049a665070cfcdf90e
art/battle-cards/unyield.webp 4293b37d47cb284c13fa80ac8b12b049
art/battle-cards/vines.webp 4e59c6df1d5dcd3f858b252f7b0d1973
art/battle-cards/wall.webp ddc639bec5f9538b3e67230e96108c6d
art/battle-cards/worldtree.webp f5d12bc37c8c156bd8aeaa0bd18df187
art/map-cards/audit.webp d0c383ed02ebe2a5c299e792c6525beb
art/map-cards/backdoor.webp 730abc6befc045702298f2448b08b01e
art/map-cards/backtrack.webp dbbbceefc161e2d3062449da612cecac
art/map-cards/bearrumor.webp 85de36c5d758af897997a487b2d94353
art/map-cards/beastaway.webp 85988260b2780f6bb87e09829c59b9a0
art/map-cards/beastcharm.webp 17f09ed2ef64fdd7f70dcd787e4ad7f8
art/map-cards/burn.webp 862c7ef2a14585f3163b64be54ffd09d
art/map-cards/closure.webp a65c95bd5b449bd89c5f47d092382c87
art/map-cards/emblems/back.webp 0c3da6b850182488d6acceba723430e8
art/map-cards/extraturn.webp 9b1bc8dc2791d907db8b269b5554b9b8
art/map-cards/fixeddice.webp 022205beea0f6bb7f55d30c0cdbcdb64
art/map-cards/freeze.webp 7ab321b3357fe6446acb0eca36b687f8
art/map-cards/homing.webp b81738e323f20c958710d804bae08bca
art/map-cards/insurance.webp 5811879dd05765846ab19dd3ba161342
art/map-cards/lawyer.webp 779aa116cd12628342f8c00cc7a046ff
art/map-cards/lost.webp e71f5dfa7b5f6d71abaece50d92030da
art/map-cards/markers/closed.webp d761eef000f6dab479d6c8c37474b665
art/map-cards/markers/rent2.webp f9639602d3a89aa102fafcb6b4a8e37b
art/map-cards/metropass.webp 74be0ef48237d4c5dcb2483917ba6fdd
art/map-cards/mirror.webp c7b06d7f29b6a34852b8c9d7351c5dbc
art/map-cards/poach.webp d55e039137a7930f9c9552b7c2d52e2e
art/map-cards/rentup.webp 3b05f41ead6f8ca2a24a0814dafaf386
art/map-cards/shield.webp 953b53ecc14bf52e0d44f1ef1df7516c
art/map-cards/snatch.webp 90e021978fc9c092c0f449e0176558dd
art/map-cards/swiftshoes.webp 77744d329ee36b52daa36c74d042b584
art/map-cards/twinroll.webp 52896e4251f0b8395a441f6bd77fa23a
art/map-cards/waiver.webp a3ee2ac74ff5e80a2d30d2c916265d5e
audio/sfx/sfx_card_block.mp3 0cc11de6799b48cd23c6ca17012c0c65
audio/sfx/sfx_card_draw.mp3 7d1c496f399097b2658c03262223f288
audio/sfx/sfx_card_freeze.mp3 5b8894428cb379e4d32b9e4ef03a7bfd
audio/sfx/sfx_card_move.mp3 55af39a284505a1bc6a5533720820e7c
audio/sfx/sfx_card_reflect.mp3 cdb81d6f2e4fee01103f5b08d1d45f70
audio/sfx/sfx_card_stamp.mp3 557075a019a5004d3d36beb65c4fc10f
audio/sfx/sfx_card_teleport.mp3 21f4df294f136868469d71ccc457470a
audio/sfx/sfx_card_trap.mp3 80d5d1f3d61da5386b1b7cf766f32fd6`;
test.each(manifest.split("\n").map((line) => line.split(" ")))(
  "%s 保留原始素材",
  (path, md5) => {
    const data = readFileSync(new URL(`../${path}`, import.meta.url));
    expect(createHash("md5").update(data).digest("hex")).toBe(md5);
  },
);
