# 花影车站 · 昆明蓝花楹的午后

一个在浏览器里跑的可交互 3D 街景：四月末的昆明教场中路，蓝花楹开成一整条紫色的街，双层巴士停在站台边。

**在线体验：<https://linjianning117.github.io/botwork/>**

[![白天的车站](screenshots/day.jpg)](https://linjianning117.github.io/botwork/)

| 花夜 | 花票 |
| --- | --- |
| ![夜间](screenshots/night.jpg) | ![花票](screenshots/ticket.jpg) |

## 怎么玩

- **拖动**旋转视角，**滚轮**缩放（手机上单指拖动、双指缩放）
- 左上角三个动作：
  - **摇落花瓣** —— 让整条街下一场花雨
  - **阅读花讯** —— 翻开三期车站手记
  - **领取花票** —— 拆开一封花笺，抽出车票，再撕下副券
- 右上角切换 **晨日 / 晚霞 / 花夜**，光线、天空和路灯都会跟着变

## 关于这个场景

场景是程序化的：没有一张外部图片，树、花瓣、站牌、车票的纹理全部由代码在运行时画进 canvas。花瓣的飘落、光线的色温、车票被撕开时纸的弯折，都是一点点调出来的。

它想留住的是那种「等车的时候，风把一整树紫色慢慢放下来」的几分钟。

## 技术

- [three.js](https://threejs.org/) 0.160 负责 3D 场景
- 全部源码打包进 **单个 HTML 文件**（约 720 KB），无外部请求，断网也能打开
- 构建：`esbuild` 把 `src/jacaranda/` 打成 IIFE，再内联进模板

## 目录结构

```
index.html            构建产物：自包含的单文件场景（GitHub Pages 直接托管它）
build.mjs             构建脚本：esbuild 打包 + 内联 CSS/JS
src/jacaranda/
  main.js             入口：相机、渲染循环、交互与镜头
  template.html       页面骨架
  styles.css          界面与排版
  street.js           街道、路面、站台
  shelter.js          候车亭与长椅
  bus.js              双层巴士
  trees.js            蓝花楹树
  botanical.js        程序化花枝与花簇
  petals.js           飘落花瓣
  textures.js         运行时绘制的纹理
  materials.js        材质
  atmosphere.js       天空、光线、时段切换
  ticket.js           花票交互（拆封 / 抽票 / 撕副券）
  optimize.js         静态网格合并
  layout.js / util.js 布局常量与工具函数
screenshots/          截图
```

## 本地构建

```bash
npm install
npm run build      # 生成 index.html
```

也可以直接双击 `index.html` 打开，不需要服务器。

## 浏览器支持

需要支持 WebGL 的现代浏览器：Chrome、Edge、Safari、Firefox 的近期版本。移动端针对窄屏单独做了布局。
