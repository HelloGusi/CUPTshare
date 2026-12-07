---
title: 题目 9 · 散景
---

# 题目 9 · 散景（Photographic bokeh）

## 题目原文

Bokeh is an effect observed in photographs that show objects at different distances from the camera and have both sharp and out-of-focus areas. If a slit is placed in front of the lens of the camera, the image may have unusual anisotropic distortions in out-of-focus areas, while in-focus areas remain undistorted and sharp. Investigate how the properties and sharpness of resulting images depend on relevant parameters.

散景是照片中物体距相机远近不同、既有清晰又有失焦区域时所呈现的效果。若在镜头前放一条狭缝，失焦区域可能出现异常的各向异性畸变，而焦内区域保持不失真、清晰。研究所得图像的清晰度与性质如何随相关参数变化。

## 进度

已建立理想薄透镜与共面任意光阑的几何和衍射成像模型，并完成简单图形的单色 PSF 数值计算，比较合焦与等量前后离焦。波动 PSF 同时包含离焦和衍射，几何 PSF 用于对照。

- [几何与衍射成像理论](./几何与衍射成像理论.md)：第 6 节介绍程序参数、各函数功能、输出文件和运行方式。
- [数值计算程序](./aperture_psf.py)
- [三种孔径的 PSF 比较图](./numerical_output/psf_comparison.png)
- [数值检查结果](./numerical_output/checks.json)

实际测量还需定义清晰度指标，预计使用 MTF50。

## 待办

- 文献调研
- 扩展物体成像、多深度及多波长计算
- MTF50 等清晰度指标与参数扫描
- 真实镜头的有效瞳面、口径裁切与模型适用范围
- 实验方案
