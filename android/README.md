# Android 壳

单 APK：加载内置的 `assets/www`，自建前端引擎直连 DeepSeek；语音直接调用 Qwen3-TTS 云端；用户在 App 内填写自己的 DeepSeek 与 Qwen-TTS Key。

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
