# Agent Note: 移除 Cherry Studio Trim 的可选功能

Status: proposed

[English](2026-12-09-trim-desktop-capabilities.md) | 中文

## Problem

精简版仍列出智能体提示词目标，并启动已从导航移除的功能所用的服务。设备配对、知识库检索、文档转换和 OCR 仍可在设置或后台运行。

## Proposal

移除这些功能专用的界面、服务注册、请求路由、模型下载和构建依赖。把提示词和网络搜索直接放在「工具」下。保留历史 SQLite 迁移和已保存的用户文件，以兼容现有配置。

## Alternatives considered

隐藏导航会保留运行中的后台代码、可调用的接口和打包开销。

## Acceptance criteria

- AC1 — 「工具」直接列出「提示词」和「网络搜索」，提示词可分配给对话助手（verification: renderer）。
- AC2 — 移除的功能没有活动请求路由、运行服务或打包的模型与运行时入口（verification: source and build）。
- AC3 — 普通对话、MCP、网络搜索和本地语音仍可构建并使用原有入口（verification: build and targeted tests）。

## Risks

对话和被移除的工具共用附件接收、用户配置和部分模型网关。需要移除专用调用，同时保留共用服务和现有数据。
