# 靈獸進化演出素材說明（docs/beast-evolution）

這個資料夾是素材分支 `assets/beast-evolution-fx` 的說明與來源檔。分支只放素材，不含任何程式碼修改。

## 內容

| 位置 | 內容 |
| --- | --- |
| `art/fx/evolution/*.png` | 進化演出特效圖 43 張（光環、光芒、光暈、衝擊波、閃白星芒、粒子 sheet、爆發序列、一般升級小閃光；每種有 `white`、`fire`、`water`、`wood`、`thunder`、`earth` 變體，閃白星芒只有白色） |
| `art/fx/evolution/evo_fx_manifest.json` | 各檔尺寸、格數、fps、屬性對應，以及全部素材（含兩個 mp3）的 md5 |
| `audio/sfx/sfx_beast_levelup.mp3` | 一般升級音效，約 1 秒 |
| `audio/sfx/sfx_beast_evolve.mp3` | 進化音效，約 2.6 秒，爆發高點在 1.35 秒 |
| `docs/beast-evolution/make_fx.py`、`regen_sheets.py` | 特效圖生成腳本（Python／numpy／Pillow／scipy，程式化繪製） |
| `docs/beast-evolution/mix_sfx.py`、`mix_sfx_v2.py` | 音效混音腳本（v2＝Andy 選定的蓄力 `rs_b`＋爆發 `ev_b`） |
| `docs/beast-evolution/make_preview.py`、`prev.py` | 預覽影片與關鍵影格的合成腳本 |
| `docs/beast-evolution/preview_portrait.mp4` | 直式預覽影片（爍芯 → 炎弧，3.4 秒，含進化音效），Andy 已看過並核准 |
| `docs/beast-evolution/preview_frames.png` | 預覽影片的 4 張關鍵影格（t＝0.55、1.25、1.52、2.90 秒） |

## 來源與授權

- 特效圖全部由上述腳本原創程式化繪製，沒有使用或模仿《虛擬人生》原作的美術。
- 音效由 ElevenLabs 文字轉音效生成後再混音：升級用候選 `lv_a`；進化用蓄力 `rs_b`（只用 `rs_b`）接爆發 `ev_b`。兩個都是 Andy 2026-12-08 試聽選定的版本。
- 音效響度約 −15 LUFS，峰值不超過 −3 dB，與 repo 既有 `audio/sfx/` 的音效相近。

## 使用注意

- 腳本裡的路徑是產生素材時的工作路徑（`/workspace/...`），只供追溯來源；遊戲執行時不會用到這些腳本。
- 遊戲端請依 `art/fx/evolution/evo_fx_manifest.json` 的格子資訊切 sprite sheet，並依靈獸屬性選變體。
