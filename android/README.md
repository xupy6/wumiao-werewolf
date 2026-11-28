# Android 壳

两个 APK 共用 `MainActivity.java`：

- `standalone`：加载 APK 内置的 `assets/www`，使用自建前端引擎直连 DeepSeek，并用 Android TTS/ASR 处理语音；用户首次打开时自行填写 Key。
- `local`：加载 `http://127.0.0.1:4173`，保留 VITS 多说话人本地语音；服务不在线时显示启动指引。

构建（本机已经准备 R8/Android 平台 jar/aapt2）：

```bash
cd ..
./scripts/build-apk.sh
```

输出在 `release/`。脚本会：

1. 构建前端；
2. `javac` + D8 生成 `classes.dex`；
3. aapt2 编译资源并打入 `assets`；
4. zipalign + apksigner 签名。

签名密钥生成在仓库外的 `~/.wumiao-signing/`，不会提交。换用新签名后安装会提示覆盖失败，需要先卸载旧版。

如果要在其他机器构建，可设置：

```bash
ANDROID_BUILD_TOOLS=/path/to/build-tools \
ANDROID_JAR=/path/to/android.jar \
R8_JAR=/path/to/r8.jar \
./scripts/build-apk.sh
```
