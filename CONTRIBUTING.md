# 蟻の庭の開発ガイド

観察だけなら [公開ページ](https://beagleworks.github.io/antsym/) を開くか、[index.html](index.html) を保存してブラウザで開けます。ここでは、同じコロニーをコードから観察し、動きを変えて確認する方法を紹介します。

## まず1匹を追う

Node.js 20 以降と npm を使います。公開ファイルを作ったバージョンは [.nvmrc](.nvmrc) に記録しています。以下のコマンドはリポジトリ直下で実行します。

```sh
git clone https://github.com/beagleworks/antsym.git
cd antsym
npm ci
npm run observe
```

[観察例](examples/first-trip.cjs) は「ひと部屋の巣」で働きアリ8番が最初の土を運び出すまで、最大1日進めます。標準形、気温25℃、乱数種809394では、開始から132・136・140・144ステップ後に土を取り、250ステップ後に巣口の外に置きます。時間は巣の時計で約100分です。結果は通路と土粒に残った作業記録から読み取ります。

別の条件を試すなら、例の `new Colony(...)` に渡す `layout` を 0 から 523932 に変えてもう一度実行します。初期形状だけを変えるときは、行動の乱数種 `seed` をそのままにします。出会う順番や作業の時刻が変わると、次の行動も変わり得ます。

## 編集してブラウザで確かめる

```sh
npm run build
npm run check
```

[ビルド処理](tools/build.mjs)はドット絵版を先に作り、フォント、資料、3D版のプログラムと一緒にルートの **`index.html`** にまとめます。このファイルを開くと変更後の作品を観察できます。GitHub Pages で配信するファイルなので、動作を変えた場合はソースと一緒に更新します。

| ファイル | 用途 |
| --- | --- |
| [ui/garden.html](ui/garden.html) | 3D版のテンプレート。ビルド後は分割版として開けます |
| [ui/classic.html](ui/classic.html) | ドット絵版のテンプレート。スクリプトの読込順もここで決まります |
| `ui/viewer.js`、`ui/アリ日和.html` | ビルド時に生成する3D用スクリプトと平面版 |
| `dist/arrow.html`、`dist/real.html` | 最初の表示を指定して確認するための単体版 |

テンプレートを変更したらビルドを再実行します。最後の2行の生成物は Git の対象外です。公開版のファイルと一致するかだけを確認する場合は、ビルドの前に `npm run build:check` を実行します。ファイルを書き換えずに比較できます。

## ソースの読み方

| 調べたいこと | 主なファイル |
| --- | --- |
| 1ステップの順序、産卵、発育、食料収支 | [colony.js](src/colony.js) と [ecology.js](src/ecology.js) |
| 分業、接触、餌の探索、フェロモン | [workers.js](src/workers.js) と [foraging.js](src/foraging.js) |
| 最初の部屋と通路の配置 | [nest-plans.js](src/nest-plans.js) |
| 3Dの空洞、掘る方向、通路内の移動 | [burrows.js](src/burrows.js)、[excavation.js](src/excavation.js)、[walk3d.js](src/walk3d.js) |
| 3D版の起動、地中の描画、個体の姿 | [main.js](spatial/main.js)、[gallery.js](spatial/gallery.js)、[ants.js](spatial/ants.js) |
| ドット絵版の起動、平面の巣 | [app.js](src/app.js) と [nest.js](src/nest.js) |
| 観察ノート、モデルの根拠、巣の保存 | [notebook.js](src/notebook.js)、[nature.js](src/nature.js)、[storage.js](spatial/storage.js) |

`Colony.step()` が時計を進めて各個体を更新します。`Colony.advance(n)` は同じ処理を n 回呼びます。1日は3,600ステップです。歩行のサンプル間隔と、コロニーの発育を進める時計には異なる縮尺を使います。詳しくは [3Dモデルの検証](research/3d.md) にまとめています。

描画を省いて計算する場合は、[3D版](tools/engine3d.cjs) または [平面版](tools/engine.cjs) を読み込みます。両方が同じグローバル名を使うため、両版を比較するときはプロセスを分けます。ブラウザ用のモジュールを増やしたら、該当する計算用の読み込み順も確認してください。

## テスト

| コマンド | 主な確認内容 |
| --- | --- |
| `npm test` | 2Dと3Dの行動、発育、衝突、掘削、履歴、保存と復元 |
| `npm run test:plans` | 初期形状、全室の接続、番号の再現、採餌、土運び |
| `npm run check` | 上記2つのテストと公開用HTMLの一致 |
| `npm run test:stress:3d`、`npm run test:stress` | 長期観察、障害物、食料枯渇と回復 |

操作や見た目を変更したときは、ビルド後にブラウザでも確認できます。

```sh
npx playwright install chromium
npm run test:browser
```

`test:browser` は巣の選択、3D版と平面版の操作、描画の有無による結果の一致を Chromium で検査します。既存の Chrome を使う場合は環境変数 `CHROME` に実行ファイルを指定できます。Firefox や WebKit では、対象ブラウザを Playwright でインストールした後、例えば `npm run test:3d -- firefox` を実行します。

## データを確かめる

通常のビルドはリポジトリの集計値を使います。Python は元の実験データを再集計するときに使います。

- `npm run validate:plans` は初期形状を変えた35例を再計算し、[記録](research/plan-runs-3d.json) と照合します。データは上書きしません。
- `npm run validate:3d` と `npm run validate` は観察ノート用の比較試行を再計算し、`src/calibration3d.js` と `src/calibration.js` をそれぞれ更新します。
- [基礎資料と文献](research/README.md) には Python で歩行や採餌のデータを再集計する手順、[立体モデルの記録](research/3d.md) には加熱や給餌の条件を変えた長期試行の手順があります。

## 変更を共有するとき

再現に使った巣の種類、巣番号、気温、操作した時点、期待した動きと実際の動きを添えると比較しやすくなります。表示だけの変更では、同じ条件でシミュレーション結果が変わらないことを確認してください。実測値やモデルの仮定を変更した場合は、出典と比較結果も観察ノートに反映してください。
