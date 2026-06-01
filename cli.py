import os
from openai import OpenAI

# 1. 创建 DeepSeek 客户端（按官方文档）
client = OpenAI(
    # 你的 API 密钥
    api_key="sk-26968f8350ee4dc6be37365d89c10199",
    # 官方地址：https://api.deepseek.com
    base_url="https://api.deepseek.com"
)

# 2. 发送请求（完全按官方文档）
response = client.chat.completions.create(
    # 模型名称
    model="deepseek-v4-pro",
    messages=[
        # 系统提示：你是一个有用的助手
        {"role": "system", "content": "你是一个有用的助手"},
        # 用户问题
        {"role": "user", "content": "你好"},
    ],
    # 是否流式输出（False=一次性返回结果）
    stream=False,
    # 推理力度：high（强推理）
    reasoning_effort="high",
    # 开启思考过程（官方参数）
        extra_body={
        "thinking": {
            "type": "enabled",  # 必须加这个！
            "enabled": True
        }
    }
)

# 3. 打印 AI 返回结果
print("AI 回答：", response.choices[0].message.content)