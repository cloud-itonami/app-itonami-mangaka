# Itonami Mangaka の連載

オリジナル漫画「三分おくれの灯台」を一話ずつ作り、検査し、公開し、告知し、記録します。物語、絵、写植はすべて AI が作ります。

- 読む: https://mangaka.itonami.app/
- 状態: https://mangaka.itonami.app/health

## 流れ

| 段 | 場所 | すること |
|---|---|---|
| 脚本 | 21mbp から Murakumo の Qwen4 | 一話ぶんの脚本を書き、`quality.mts` の検査と編集の読み直しを通す。第1話だけは `series/chapters/001.json` にある |
| 作画と検査 | gad | ComfyUI（Animagine XL 4.0）で一コマずつ描く。タガーが人物、文字の混入、年齢区分を見る。外れたコマは描き直す |
| 写植と検査 | gad | ネットワークのないブラウザーで一頁ずつ組む。文字は書体で組み、画像モデルには描かせない |
| 公開 | 21mbp | 頁を Yataverse に置き、読み戻し、D1 に一行加える |
| 告知 | 21mbp | 章の URL が読めることを確かめ、west-manifest の規則 31 を通してから aozora.app に一度だけ投稿する |
| 記録 | 21mbp | 内容の SHA-256 をローカルの Anvil（chainId 31337）に記録し、読み戻して照合する。公開チェーンや本番の L1 ではない |

検査を一つでも落とすと、公開には進みません。

## 予定

launchd が毎時 17 分に `tick` を呼びます。新しい話は前の公開から 23 時間たつまで始めないので、一日一話までです。
一話に使うのは gad の GPU が約 40 分、Qwen4 が短い要求を一つずつ約 15 回です。Murakumo の空きが 7 以上のときだけ要求するので、六つの枠は空いたままです。

## 使い方

```
node serial/src/install.mts install     # main から固定版を作り、launchd に登録する
R=~/.local/share/itonami-mangaka/current/mangaka/serial/src/run.mts
node $R status
node $R stop "理由"                      # 次の段へ進まない。描いた絵は残る
node $R start
node $R tick                            # 今すぐ一回動かす
node $R withdraw <chapter id>           # 投稿を消し、公開を取りやめる。同じ id は二度と公開しない
node serial/src/install.mts rollback    # 一つ前の固定版に戻す
node serial/src/install.mts remove      # 予定を外す
```

reader の公開は `node web/deploy.mts --wrangler <bin> --policy <west-manifest の docs/process-cycle/ontology>`。戻すコマンドは実行時に表示します。

## 失敗したとき

どの段も、先に今ある結果を見てから動きます。次の `tick` が続きから進めるので、手で消すものはありません。

- `failed`: 接続などの失敗。次の `tick` がやり直す。
- `blocked`: 検査で止まった。絵は最大 15 回まで描き直し、それでも通らなければ人が見るまで止まる。
- 投稿の返事が届かなかったときは、アカウントの投稿一覧で章の URL を探す。あれば投稿し直さない。

記録は `~/.local/state/itonami-mangaka/` の `runs.jsonl`、`audit.jsonl`、`tick.log` にあります。

## ライセンス

| もの | ライセンス | 確かめた所 |
|---|---|---|
| Animagine XL 4.0 | CreativeML Open RAIL++-M。出力の公開と商用利用が可 | Hugging Face のモデルカード（2026-12-29） |
| WD ViT Tagger v3 | Apache-2.0。検査だけに使う | Hugging Face のモデルカード（2026-12-29） |
| しっぽりアンチック B1、デラゴシック One、レゲエ One、ZEN 角ゴシック NEW | SIL OFL 1.1 | google/fonts の OFL.txt（2026-12-29） |

特定の作家や作品をまねる指示は、`quality.mts` が拒みます。
