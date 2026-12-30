# Itonami Mangaka の連載

オリジナル漫画「三分おくれの灯台」を一話ずつ作り、検査し、公開し、告知し、記録します。物語、絵、写植はすべて AI が作ります。

- 読む: https://mangaka.itonami.app/ （英語: https://mangaka.itonami.app/en/）
- 状態: https://mangaka.itonami.app/health

## 流れ

| 段 | 場所 | すること |
|---|---|---|
| 脚本 | 21mbp | 4 話までは `series/chapters/` にある。5 話からは製作係（`maker.mts`）が作る |
| 作画と検査 | gad | ComfyUI（Animagine XL 4.0）で一コマずつ描く。タガーが人物、文字の混入、年齢区分を見る。外れたコマは描き直す |
| 写植と検査 | gad | ネットワークのないブラウザーで一頁ずつ組む。文字は書体で組み、画像モデルには描かせない |
| 公開 | 21mbp | 頁を Yataverse に置き、読み戻し、D1 に一行加える |
| 告知 | 21mbp | 章の URL が読めることを確かめ、west-manifest の規則 31 を通してから aozora.app に一度だけ投稿する |
| 記録 | 21mbp | 内容の SHA-256 をローカルの Anvil（chainId 31337）に記録し、読み戻して照合する。公開チェーンや本番の L1 ではない |

検査を一つでも落とすと、公開には進みません。

## 予定

launchd が毎時 17 分に `tick` を呼びます。創刊の三話までは続けて、その後は週に一話を公開します。
一話に使うのは gad の GPU が約 25 分です。Murakumo は使わないので、六つの枠は空いたままです。
検査の済んだ話がなくなると `waiting` を記録して待ちます。

## 製作係

5 話からは、launchd が日に四回 `maker.mts make` を呼びます。検査の済んだ話が二つ在庫にあれば何もしません。足りなければ次の話を作ります。

1. Claude が脚本を書く。決まりの検査と、別の Claude の編集者の査読を通るまで直す（6 回まで）。
2. 別の Claude が絵コンテを作る。各コマを画像モデルに伝わる言葉に直し、見えなければならない物を `needs` に書く。
3. gad で描いて組む。タガーが人物の見た目を、顔の検出が文字のかぶりを見る。`needs` の物がタガーに見えないときは三枚まで描き、一番よい絵を次の目に任せる。
4. 別の Claude が全頁を見る。直すところがあれば、描き直し、別の構図、せりふ、吹き出しの場所のどれかを選ぶ（16 周まで）。二度断られたコマは四枚描き、表紙と見くらべて一枚を選ぶ。
5. 初めて読む Claude が一話を通して読む。通れば `chapters/<id>/made.json` に脚本と全頁のハッシュを書き、在庫に入る。

公開の側は、在庫の脚本と頁がこのハッシュと一つでも違えば公開しません。回数を使い切ると話は `blocked` になり、理由が `maker.mts status` と `/health` に出ます。

```
M=~/.local/share/itonami-mangaka/current/mangaka/serial/src/maker.mts
node $M status      # 在庫、製作中の話、止まった理由
node $M resume      # 止まった話を、回数を戻して続ける
node $M make        # 次の予定を待たずに作る
```

- 人物の見た目は `series/looks.json` で一つに決めた。源さんはいつも明るい肌、カイはいつも白黒のしまのマフラーと黒いダブルのコート。4 話までの絵と脚本は変えない。
- Claude は契約中の定額の範囲だけで使う。上限に達したら待ち、次の予定で続きから進める。
- ComfyUI は描くときだけ起こし、自分で起こしたときは終わりに止める。
- 選んだ理由は `osdk/maker.decision.mts` にある。Qwen4 に書かせる試しは、筋が通らず英語や中国語が混じったため採らなかった。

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

## ほかの言語の版

言語、既定の言語、代わりに見せる順、書体と大きさ、画面の文言、用語は `osdk/locales.mts` だけで決めます。
写植、サイト、公開の処理は同じ定義を読むので、言語の一覧をほかの場所に書きません。設計の判断は `osdk/locales.decision.mts` にあります。

```
node serial/src/edition.mts check    <chapter id> en-US   # 訳の抜け、数字、用語、原文との対応を見る
node serial/src/edition.mts review   <chapter id> en-US   # 訳者と別の Claude が全行を読む
node serial/src/edition.mts letter   <chapter id> en-US   # gad で組み、頁を検査して手元に戻す
node serial/src/edition.mts publish  <chapter id> en-US   # 頁、行、版のハッシュ。投稿はしない
node serial/src/edition.mts withdraw <chapter id> en-US
```

- 訳は `series/translations/<言語>/NNN.json`。絵は原版のものをハッシュで確かめて使い、描き直さない。
- 横書きの文字は、顔、効果音、ほかの吹き出しを避けて置く。顔の 6% より多くを隠すと止まる。
- 顔が見つからない人物のコマは測れない。頁を見て、`looked` に見たことを書くまで止まる。`letter` のあとは必ず全頁を見る。
- 版は原版の行、頁、ハッシュ、投稿を変えない。訳のない話は日本語のまま見せ、毎週の公開は訳を待たない。
- Claude は契約中の定額の範囲だけで使う。API キーや超過課金を見つけたら止まる。

## 失敗したとき

どの段も、先に今ある結果を見てから動きます。次の `tick` が続きから進めるので、手で消すものはありません。

- `waiting`: 次の脚本がまだない。
- `failed`: 接続などの失敗。次の `tick` がやり直す。
- `production: …`: 製作係が止まっている。`maker.mts status` で理由を見て、直して `resume`。
- `blocked`: 検査で止まった。絵は最大 15 回まで描き直し、それでも通らなければ人が見るまで止まる。
- 投稿の返事が届かなかったときは、アカウントの投稿一覧で章の URL を探す。あれば投稿し直さない。

記録は `~/.local/state/itonami-mangaka/` の `runs.jsonl`、`audit.jsonl`、`tick.log`、`maker.jsonl`、`maker.log` にあります。

## ライセンス

| もの | ライセンス | 確かめた所 |
|---|---|---|
| Animagine XL 4.0 | CreativeML Open RAIL++-M。出力の公開と商用利用が可 | Hugging Face のモデルカード（2026-12-29） |
| WD ViT Tagger v3 | Apache-2.0。検査だけに使う | Hugging Face のモデルカード（2026-12-29） |
| Comic Neue Bold（英語版のせりふ） | SIL OFL 1.1 | google/fonts の OFL.txt（2026-12-30） |
| deepghs anime_face_detection v1.4_s | MIT。検査と文字の配置だけに使う | Hugging Face のモデルカード（2026-12-30） |
| しっぽりアンチック B1、デラゴシック One、レゲエ One、ZEN 角ゴシック NEW | SIL OFL 1.1 | google/fonts の OFL.txt（2026-12-29） |

特定の作家や作品をまねる指示は、`quality.mts` が拒みます。
