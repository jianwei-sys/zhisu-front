import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { buildingApi } from '../../api/dorm'
import { classApi, collegeApi } from '../../api/org'

/**
 * 组织域四个页面共用的下拉选项（学院 / 班级 / 楼栋）。
 * 用独立 queryKey，避免和列表页的 ['colleges', {…}] 混在一起。
 */
export function useOrgOptions() {
  const colleges = useQuery({
    queryKey: ['org-options', 'colleges'],
    queryFn: () => collegeApi.list({ size: 100 }),
    staleTime: 60_000,
  })
  const classes = useQuery({
    queryKey: ['org-options', 'classes'],
    queryFn: () => classApi.list({ size: 100 }),
    staleTime: 60_000,
  })
  const buildings = useQuery({
    queryKey: ['buildings'],
    queryFn: buildingApi.list,
    staleTime: 60_000,
  })

  const collegeOptions = useMemo(
    () => (colleges.data ?? []).map((c) => ({ value: c.id, label: c.college_name })),
    [colleges.data],
  )
  const classOptions = useMemo(() => {
    const nameOf = (id: number | null) =>
      colleges.data?.find((c) => c.id === id)?.college_name ?? (id ? `#${id}` : '')
    return (classes.data ?? []).map((c) => ({
      value: c.id,
      label: `${nameOf(c.college_id)} / ${c.class_name}`,
    }))
  }, [classes.data, colleges.data])
  const buildingOptions = useMemo(
    () => (buildings.data ?? []).map((b) => ({ value: b.id, label: b.building_name })),
    [buildings.data],
  )

  return { collegeOptions, classOptions, buildingOptions }
}
