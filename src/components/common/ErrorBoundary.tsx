import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button, Result, Space, Typography } from 'antd'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
  stack: string
}

/**
 * 全局渲染兜底：任何一个页面抛错都不该变成白屏。
 * 类组件是 React 的硬性要求（目前没有 hook 版的 componentDidCatch）。
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, stack: '' }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(_error: Error, info: ErrorInfo) {
    // 这里只做本地留痕，接入监控后把 error + info.componentStack 上报即可
    this.setState({ stack: info.componentStack ?? '' })
  }

  private reset = () => this.setState({ error: null, stack: '' })

  render() {
    const { error, stack } = this.state
    if (!error) return this.props.children

    return (
      <Result
        status="error"
        title="页面出错了"
        subTitle="这是前端渲染异常，不是后端接口报错。可以先重试；如果反复出现，把下面的信息反馈给开发。"
        extra={
          <Space>
            <Button type="primary" onClick={this.reset}>
              重试
            </Button>
            <Button onClick={() => location.reload()}>刷新整页</Button>
          </Space>
        }
      >
        <Typography.Paragraph type="danger" style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
          {error.name}: {error.message}
        </Typography.Paragraph>
        {stack && (
          <Typography.Paragraph type="secondary" style={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>
            {stack.split('\n').slice(0, 6).join('\n')}
          </Typography.Paragraph>
        )}
      </Result>
    )
  }
}
