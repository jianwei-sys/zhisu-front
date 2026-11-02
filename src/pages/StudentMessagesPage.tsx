import { Card, Tabs } from 'antd'
import StudentNotificationList from '../components/student/StudentNotificationList'
import StudentThreadPanel from '../components/student/StudentThreadPanel'
import StudentNoticesPage from './StudentNoticesPage'

/** 学生消息中心：站内信 + 宿舍公告 + 留言板 */
export default function StudentMessagesPage() {
  return (
    <Card size="small" styles={{ body: { paddingTop: 8 } }}>
      <Tabs
        items={[
          { key: 'notifications', label: '站内信', children: <StudentNotificationList /> },
          { key: 'notices', label: '宿舍公告', children: <StudentNoticesPage /> },
          { key: 'threads', label: '留言板', children: <StudentThreadPanel /> },
        ]}
      />
    </Card>
  )
}
