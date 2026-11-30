# 后台任务

让模型在后台跑耗时命令，比如开发服务器或长测试，不用干等。

![后台任务](./diagram.svg)

- `bg_task_start` 启动命令，可以设超时
- `bg_task_output` 读取最新输出
- `bg_task_stop` 停止任务；会话关闭时任务一起结束
