# botwork

两个打开就能玩的浏览器场景。代码、场景与交互均由 **DSH（DeepSeek Harness）** 编写。

> 作品的构思与提示词部分参考了网络上的公开内容；如果这里有引用不当之处，欢迎指出，会及时修改或标注来源。

| 作品 | 在线玩 | 是什么 |
| --- | --- | --- |
| **花影车站 · 昆明蓝花楹的午后** | <https://orzyui.github.io/botwork/> | 可交互的 3D 街景，约 5 分钟 |
| **雨夜便利店 · 全四幕** | <https://orzyui.github.io/botwork/rainy-night/> | 分幕叙事小品，约 5 分钟 |

---

## 花影车站 · 昆明蓝花楹的午后

四月末的昆明教场中路，蓝花楹开成一整条紫色的街，双层巴士停在站台边。

[![白天的车站](screenshots/day.jpg)](https://orzyui.github.io/botwork/)

| 花夜 | 花票 |
| --- | --- |
| ![夜间](screenshots/night.jpg) | ![花票](screenshots/ticket.jpg) |

**怎么玩**

- **拖动**旋转视角，**滚轮**缩放（手机上单指拖动、双指缩放）
- 左上角三个动作：**摇落花瓣** / **阅读花讯** / **领取花票**（拆开信封 → 抽出车票 → 撕下副券）
- 右上角切换 **晨日 / 晚霞 / 花夜**

场景是程序化的：没有一张外部图片，树、花瓣、站牌、车票的纹理全部由代码在运行时画进 canvas。

---

## 雨夜便利店 · 全四幕

一个雨夜，四位客人先后来到 HOSHI MART。你替他们拿一罐热咖啡、点一根生日蜡烛、拨一通电话、修一把伞。天亮时，雨停了，店里留下了一些不属于商品的东西。

[![标题画面](screenshots/rainy-title.jpg)](https://orzyui.github.io/botwork/rainy-night/)

![对白](screenshots/rainy-dialogue.jpg)

**怎么玩**

- **拖动**旋转箱庭，滚轮或双指缩放；点击场景里的物件与客人互动
- 每一幕只有一位客人、一个具体的请求；找到对应的东西递给他
- 四幕之间有时间的跳跃，灯光和雨势会跟着走；单次游玩 5 分钟左右
- 建议戴耳机——雨声是体验的一部分

没有失败、没有倒计时、没有评分。你只是完整地经历了一个夜班。

---

## 提示词合集

[`prompts/`](prompts/README.md) 收集了这两个作品同类的场景提示词：5 个 Three.js 交互场景、1 份游戏制作流程、1 个图像提示词，另有使用建议。

> 这些提示词整理自互联网公开内容，**非本人原创**，版权归原作者；仓库里只做了分类与排版，正文未改写，仅供学习参考。

## 技术

- [three.js](https://threejs.org/) 0.160，纯前端，无后端
- 每个作品都打包成**单个 HTML 文件**，无外部请求，断网也能打开
- 构建：`esbuild` 把源码打成 IIFE，再连同 CSS 一起内联进模板

## 目录结构

```
index.html                 花影车站（构建产物，Pages 首页）
rainy-night/index.html     雨夜便利店（构建产物）
build.mjs                  构建花影车站
rainy-night/build.mjs      构建雨夜便利店
src/jacaranda/             花影车站源码
rainy-night/src/           雨夜便利店源码
rainy-night/vendor/        雨夜便利店用到的 three addon
screenshots/               README 用图
```

## 本地构建

```bash
npm install
npm run build      # 两个作品一起构建
```

构建产物也可以直接双击打开，不需要服务器。

## 浏览器支持

需要支持 WebGL 的现代浏览器：Chrome、Edge、Safari、Firefox 的近期版本。两个作品都针对手机窄屏单独做过布局。
