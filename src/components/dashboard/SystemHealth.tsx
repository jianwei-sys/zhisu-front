import { useQuery } from '@tanstack/react-query'
import { Alert, Card, Descriptions, Space, Tag, Typography } from 'antd'
import { aiHealth, health } from '../../api/system'

function StatusTag({ ok }: { ok: boolean }) {
  return <Tag color={ok ? 'green' : 'red'}>{ok ? '正常' : '不可用'}</Tag>
}

/**
 * 依赖服务状态。注意 qdrant / ollama 走 httpx，如果后端进程带 HTTP_PROXY
 * 会一律返回 502 —— 这不代表服务没起，排查时先看这一点（规格 12.21）。
 */
export default function SystemHealth() {
  const healthQuery = useQuery({
    queryKey: ['health', 'deep'],
    queryFn: async () => {
      try {
        return await health(true)
      } catch {
        return null
      }
    },
    retry: false,
    staleTime: 30_000,
  })

  const aiQuery = useQuery({
    queryKey: ['health', 'ai'],
    queryFn: async () => {
      try {
        return await aiHealth()
      } catch {
        return null
      }
    },
    retry: false,
    staleTime: 30_000,
  })

  const checks = healthQuery.data?.checks ?? {}
  const badAi = aiQuery.data && (aiQuery.data.qdrant !== 'ok' || aiQuery.data.ollama !== 'ok')

  return (
    <Card size="small" title="依赖服务状态">
      {healthQuery.data ? (
        <Descriptions column={2} size="small">
          <Descriptions.Item label="MySQL">
            <StatusTag ok={!!checks.mysql} />
          </Descriptions.Item>
          <Descriptions.Item label="Redis">
            <StatusTag ok={!!checks.redis} />
          </Descriptions.Item>
          <Descriptions.Item label="Qdrant">
            <StatusTag ok={!!checks.qdrant} />
          </Descriptions.Item>
          <Descriptions.Item label="Ollama">
            <StatusTag ok={!!checks.ollama} />
          </Descriptions.Item>
        </Descriptions>
      ) : (
        <Alert type="warning" showIcon message="无法获取 /health?deep=1，请确认后端已启动" />
      )}

      {aiQuery.data && (
        <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0, fontSize: 12 }}>
          AI 通道：qdrant {aiQuery.data.qdrant} / ollama {aiQuery.data.ollama}
        </Typography.Paragraph>
      )}

      {badAi && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 8 }}
          message="向量库或模型不可达，知识库重建索引与 AI 问答会失败"
          description={
            <Space direction="vertical" size={0} style={{ fontSize: 12 }}>
              <span>若容器确实在运行，检查后端启动时是否带 HTTP_PROXY —— 本地地址被代理后会返回 502。</span>
              <span>重建索引此时仍会返回 200，但 index_status=3，错误写在 index_error 里。</span>
            </Space>
          }
        />
      )}
    </Card>
  )
}
