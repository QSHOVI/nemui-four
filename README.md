# nemui four

**[▶ 바로 하기 / 今すぐ遊ぶ](https://qshovi.github.io/nemui-four/)**

![nemui four](screenshot.png)

졸린 눈과 두는 3D 사목. 이기면 상대가 잠들고, 지면 잠이 깹니다.<br>
眠い目と遊ぶ3D四目並べ。勝つと相手は眠り、負けると目を覚まします。

- 난이도 3단계, 한국어·일본어, PC와 폰 / 難易度3段階、韓国語・日本語、PCとスマホ
- 마우스·터치, 키보드 `1`~`7` `←` `→` `Enter` / マウス・タッチ、キーボード対応

## 구조 / しくみ

| 파일 | 내용 |
|---|---|
| `solver.js` | 상대의 두뇌. 최대 5수 앞까지 읽는 알파베타 탐색 / 最大5手先まで読むアルファベータ探索 |
| `main.js` | 화면, 소리, 게임 진행 ([Three.js](https://threejs.org/)) |

```
python -m http.server     # http://localhost:8000
node --test               # 두뇌 테스트 / ソルバーのテスト
```

MIT License. `vendor/`의 Three.js도 MIT License입니다.
