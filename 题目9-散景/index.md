---
title: 题目 9 · 散景
---

# 题目 9 · 散景（Photographic bokeh）

## 题目原文

Bokeh is an effect observed in photographs that show objects at different distances from the camera and have both sharp and out-of-focus areas. If a slit is placed in front of the lens of the camera, the image may have unusual anisotropic distortions in out-of-focus areas, while in-focus areas remain undistorted and sharp. Investigate how the properties and sharpness of resulting images depend on relevant parameters.

散景是照片中物体距相机远近不同、既有清晰又有失焦区域时所呈现的效果。若在镜头前放一条狭缝，失焦区域可能出现异常的各向异性畸变，而焦内区域保持不失真、清晰。研究所得图像的清晰度与性质如何随相关参数变化。

## 进度

初步想法：决定实际图像的是理想图像的光强分布，与PSF(点扩散函数)，关键在于计算PSF。PSF可分为两部分贡献：几何光学成像与衍射效应，两者贡献此消彼长。实际测量时还要定义清晰度的指标，预计使用MTF50。

## 待办

- 文献调研
- 物理模型
- 实验方案
