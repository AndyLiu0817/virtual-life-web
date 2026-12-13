# 追獵者・人形 立繪與劇情 CG（hunter-human）

只含素材與說明，**沒有程式碼**。給之後的 Codex 任務「追獵者人形與劇情 CG 接入」使用（規格：`追獵者人形與劇情CG接入_Codex規格.md`）。

- 設定稿：追獵者人形定稿 v1（Andy 2026-12-10 核可，柬埔寨時間 UTC+7）。立繪、站姿與三組 CG 也都經 Andy 核可。
- 原創，不含《虛擬人生》原作美術。與巨獸形（`art/boss/hunter/`）是同一個角色的另一種型態；巨獸形的檔案沒有動到。

## 本資料夾（`src/chenxi-tiles/hunter-art/`，仿 `shadow-art/`、`npc-art/`）
| 檔案 | 規格 | 用途 |
| --- | --- | --- |
| `hunter-calm.webp` | 256×492 RGBA 有損 WebP（VP8X+ALPH+VP8） | 對話立繪：平靜／壓迫（對應影 `shadow-calm`） |
| `hunter-smirk.webp` | 同上 | 一點點冷笑（對應影 `shadow-mock`） |
| `hunter-stern.webp` | 同上 | 嚴厲（對應影 `shadow-annoyed`） |
| `hunter-stand.webp` | 640×1160 RGBA 有損 WebP，正面、腳底中央為錨點 | 場景站姿，取代 `.chenxi-script-hunter` 土色剪影 |
| `hunter-stand-frames.json` | 畫布、`baseline_y=1140`、身高 1107 | 站姿與立繪的數字 |
| `preview/` | 設定圖定稿、立繪與影並排、模擬畫面、CG 總覽 | 僅供參考，不被程式載入 |

- 立繪的畫法跟影一致：頭頂約 y=24、頭約佔 20% 高、膝蓋以上、底邊切齊畫布；沒有 `shaken`、`awake1`、`awake2`（人形不動搖，也沒有對應劇情）。
- 立繪面向畫面中央微轉；站姿面向正前方。額頭裂痕兩者一致。

## 劇情 CG（`art/story/`，沿用 `cg_graduation_{male,female}_1280.jpg` 的命名）
| 檔案 | 場次 |
| --- | --- |
| `cg_boss_entrance_{male,female}_{1280,portrait}.jpg` | 10 魔王登場（廣場，影與追獵者走來） |
| `cg_boss_transform_{male,female}_{1280,portrait}.jpg` | 11-2 變身（追獵者伏地、背後巨獸浮現） |
| `cg_chenxi_failure_{male,female}_{1280,portrait}.jpg` | 失敗（套房門口，追獵者推門） |

- 橫向 `_1280.jpg` 為 1280×720，直向 `_portrait.jpg` 為 720×1280，男女版除主角外逐像素近乎相同。玩家的靈獸畫成抽象暖光，不是特定靈獸。
- **沒有附 webp**：repo 的 story CG 一律是 jpg；而且 `tests/browser/sprite-edges.spec.ts` 會掃 `art/story/**/*.webp`，要求有透明邊（不透明的 CG webp 會讓該測試失敗）。若之後要 webp，請放別的資料夾。

## 為什麼放這裡
- 立繪放 `src/chenxi-tiles/hunter-art/`：影（`shadow-art/`）與 NPC（`npc-art/`）的立繪都在這一層，用 `import.meta.glob` 載入。
- 站姿也放同一層，不放 `art/boss/hunter/`：那個資料夾有 `tests/hunter-body-art.test.ts` 逐檔檢查，我不想動到。
- CG 放 `art/story/`：與畢業 CG 同一個約定。
