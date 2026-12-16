# ライブラリ、フォント、観測資料

以下は「蟻の庭」で使用した第三者の成果物です。表のライセンスは各行に挙げた成果物に対応します。本作独自のコードとデザインには別途ライセンスを設定していません。

## JavaScript

| 名称 | 用途 | ライセンス |
| --- | --- | --- |
| [Three.js](https://github.com/mrdoob/three.js) 0.180.0 | 立体の形状、カメラ、WebGL 描画 | MIT |
| [fflate](https://github.com/101arrowz/fflate) 0.8.2 | ブラウザでの長期記録の圧縮と展開 | MIT |
| [esbuild](https://github.com/evanw/esbuild) 0.25.11 | JavaScript とデータの結合、圧縮 | MIT |
| [Playwright](https://github.com/microsoft/playwright) 1.62.1 | 開発時のブラウザ操作テスト | Apache-2.0 |

バージョンは [package-lock.json](package-lock.json) に固定しています。[ビルド処理](tools/build.mjs)は Three.js、fflate、esbuild の著作権表示とライセンス本文を各パッケージから読み取り、単体 HTML に収めます。Playwright はテスト環境でのみ実行します。

## ドット絵版のフォント

| ファイル | フォント | 著作権表示とライセンス本文 |
| --- | --- | --- |
| `ui/assets/round.woff2` | M PLUS Rounded 1c | [The Rounded M+ Project Authors / SIL OFL 1.1](ui/assets/mplus-license.txt) |
| `ui/assets/jersey.woff2` | Jersey 10 | [The Soft Type Project Authors / SIL OFL 1.1](ui/assets/jersey-license.txt) |

どちらのフォントもドット絵版の HTML にライセンス本文と一緒に埋め込みます。

## 研究資料

[基礎資料と文献](research/README.md) と [立体モデルの記録](research/3d.md) に、観測値の出典と単位、欠測区間の扱い、モデルでの使い方を記載しています。軌跡データの出典の一つは [Khuong ほか（2013）](https://doi.org/10.1371/journal.pone.0076531) の補足資料です。

リポジトリには集計値、集計用コード、シミュレーションの出力を収めています。元の実験ファイルは、再集計時に [measure.py](tools/measure.py) と [inclines.py](tools/inclines.py) が配布元から取得します。取得先のファイルが変わっていた場合は、SHA-256 の照合で処理を止めます。
