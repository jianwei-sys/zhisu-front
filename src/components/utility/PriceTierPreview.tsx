import { Alert, Space, Tag, Typography } from 'antd'
import { PRICE_TYPE_UNIT, type UtilityPrice } from '../../api/types'

export interface TierIssue {
  level: 'error' | 'warning'
  text: string
}

/**
 * 把同一类型的价目整理成「当前生效阶梯」。
 *
 * 后端 `_active_prices` 的口径（services/utility.py）：
 * 只看 status=1 且账期落在 [effective_date, expire_date] 的记录，
 * 同一 tier_no 若有多条历史版本，取 effective_date 最新的一条。
 * 所以预览必须先按 tier_no 去重，否则会被历史版本误判成「重叠」。
 */
export function buildTierPreview(rows: UtilityPrice[]) {
  const enabled = rows.filter((r) => r.status === 1)

  const latestByTier = new Map<number, UtilityPrice>()
  enabled.forEach((row) => {
    const current = latestByTier.get(row.tier_no)
    if (!current) {
      latestByTier.set(row.tier_no, row)
      return
    }
    if (
      row.effective_date > current.effective_date ||
      (row.effective_date === current.effective_date && row.id > current.id)
    ) {
      latestByTier.set(row.tier_no, row)
    }
  })

  const tiers = [...latestByTier.values()].sort((a, b) => a.tier_start - b.tier_start || a.tier_no - b.tier_no)
  const issues: TierIssue[] = []

  if (!tiers.length) {
    issues.push({
      level: 'warning',
      text: '该类型没有启用的价目档位，出账时用量费用会按 0 计算',
    })
    return { tiers, issues }
  }

  if (Number(tiers[0].tier_start) > 0) {
    issues.push({
      level: 'warning',
      text: `0 ~ ${tiers[0].tier_start} 没有档位覆盖，这段用量不计费`,
    })
  }

  tiers.forEach((tier, index) => {
    if (tier.tier_end !== null && Number(tier.tier_end) <= Number(tier.tier_start)) {
      issues.push({
        level: 'error',
        text: `档位 ${tier.tier_no} 的档止 ${tier.tier_end} 不大于档起 ${tier.tier_start}，这一档不会产生任何用量`,
      })
    }
    const prev = tiers[index - 1]
    if (!prev) return
    if (prev.tier_end === null) {
      issues.push({
        level: 'warning',
        text: `档位 ${prev.tier_no} 没有档止（无上限），排在它后面的档位实际不会生效`,
      })
      return
    }
    const prevEnd = Number(prev.tier_end)
    const start = Number(tier.tier_start)
    if (prevEnd < start) {
      issues.push({
        level: 'warning',
        text: `缺口：${prevEnd} ~ ${start} 没有档位覆盖，这段用量不计费`,
      })
    } else if (prevEnd > start) {
      issues.push({
        level: 'warning',
        text: `重叠：${start} ~ ${prevEnd} 落在两档里，后端会把两段的区间宽度相加，重叠部分等于重复收费`,
      })
    }
  })

  const quotaMismatch = tiers.filter((t) => Number(t.free_quota) !== Number(tiers[0].free_quota))
  if (quotaMismatch.length) {
    issues.push({
      level: 'warning',
      text: `免费额度只取第一档的 ${tiers[0].free_quota}，其余档位填的额度不参与计费`,
    })
  }

  return { tiers, issues }
}

const fmtAmount = (v: number) => Number(v).toLocaleString('zh-CN', { maximumFractionDigits: 2 })

/** 阶梯预览：把档位画成一条链，并列出缺口/重叠/非法区间 */
export default function PriceTierPreview({
  priceType,
  rows,
}: {
  priceType: number
  rows: UtilityPrice[]
}) {
  const { tiers, issues } = buildTierPreview(rows)
  const unit = PRICE_TYPE_UNIT[priceType] ?? ''

  return (
    <div style={{ marginBottom: 16 }}>
      <Typography.Text type="secondary">
        当前生效阶梯（只统计启用中的档位，同档位取生效日期最新的一条）
      </Typography.Text>
      <div style={{ margin: '8px 0 12px' }}>
        {tiers.length ? (
          <Space size={8} wrap>
            {tiers.map((tier) => (
              <Tag key={tier.id} color="blue" style={{ padding: '4px 8px', fontSize: 13 }}>
                {tier.tier_end === null
                  ? `${fmtAmount(tier.tier_start)} ${unit}以上`
                  : `${fmtAmount(tier.tier_start)} – ${fmtAmount(tier.tier_end)} ${unit}`}
                <b style={{ marginLeft: 6 }}>{Number(tier.unit_price).toFixed(4)} 元</b>
              </Tag>
            ))}
          </Space>
        ) : (
          <Typography.Text type="secondary">暂无启用档位</Typography.Text>
        )}
      </div>
      {issues.length > 0 && (
        <Space direction="vertical" size={6} style={{ display: 'flex' }}>
          {issues.map((issue) => (
            <Alert
              key={issue.text}
              type={issue.level === 'error' ? 'error' : 'warning'}
              showIcon
              message={issue.text}
            />
          ))}
        </Space>
      )}
    </div>
  )
}
