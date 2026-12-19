# 云音乐骰子 · NCM Dice

给 Mac 版网易云音乐的**原生播放模式按钮**加上「真随机」和「不连播」。

<p><img src="Docs/Playback.png" width="420" alt="网易云音乐 Mac 版播放栏，上一首左侧的播放模式按钮已切到五点骰子"></p>

骰子就在「上一首」左边，左键切换，右键直接选。启动器加载完脚本就退出，不用装插件框架，也没有悬浮窗。

![左键切换骰子、右键选模式、设置和重置随机种子](Docs/Demo.gif)

*用五首模拟歌曲演示。[查看完整动图](Docs/Demo.gif)*

## 背景

网易云音乐 [Mac 版 3.1.15](Docs/Development.md#原版随机播放) 的随机播放是先「洗牌」，再依次播放。只要顺序没变，退回上一首再切回来，还是刚才那首歌。

我想等到切歌的那一刻再随机选下一首。这个版本没有这样的选项，就自己加上了。

## 功能

- **⚄ 五点 · 真随机**　点「下一首」或歌曲播完时，从整个队列等概率抽取，允许重复。
- **⚁ 两点 · 不连播**　有其他歌可选时，跳过当前这首再抽。
- **随机种子**　在「设置 → 云音乐骰子」或右键菜单里填写。重置后可以复现同一队列的抽取顺序，留空使用系统随机。

<details>
<summary>设置和右键菜单截图</summary>

![网易云音乐设置里的独立分区和播放模式右键菜单](Docs/Controls.png)

两点模式还需要从同一首歌开始，才能复现顺序。

</details>

## 安装

需要 macOS 13+，网易云音乐安装在 `/Applications/NeteaseMusic.app`。在 Apple 芯片 Mac、网易云音乐 3.1.15 上测试过。

[下载 Apple 芯片版](https://github.com/zhouyeyu/NCM-Dice/releases)（未经 Apple 公证），解压后拖入「应用程序」。从源码安装需 Xcode 或 Command Line Tools。

```bash
git clone https://github.com/zhouyeyu/NCM-Dice
cd NCM-Dice
./install.sh
```

<details>
<summary>复制给 Agent 安装</summary>

```text
请克隆 https://github.com/zhouyeyu/NCM-Dice
检查脚本后，在仓库根目录运行 ./install.sh。
若 /Applications 不可写，改用
./install.sh "$HOME/Applications"
核验签名并告知安装路径，不用启动网易云音乐。
```

</details>

用 ⌘Q 退出网易云音乐，打开[云音乐骰子](Docs/Launcher.png)，点击「启动网易云音乐」。下次直接打开网易云音乐即可恢复原版。

> 启动器会开启本机调试端口，其他本机进程可能借此访问播放器。完全退出网易云音乐后端口关闭。[安全说明](SECURITY.md)

[开发与测试](Docs/Development.md) · [更新记录](CHANGELOG.md) · [参与贡献](CONTRIBUTING.md) · [MIT](LICENSE)
