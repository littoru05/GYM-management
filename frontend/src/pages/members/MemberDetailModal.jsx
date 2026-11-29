import { Calendar, CreditCard, HeartPulse, Mail, MapPin, Pencil, Phone, User } from 'lucide-react'
import Modal from '../../components/common/Modal'
import Badge from '../../components/common/Badge'
import Button from '../../components/common/Button'
import { useMemberQuery } from '../../hooks/useMembers'
import { formatCurrency, formatDate } from '../../utils/formatters'
import { extractMemberHealthNote, normalizeMemberGender } from './memberHelpers'

const STATUS_BADGE = {
  ACTIVE: { color: 'green', label: 'Đang tập' },
  EXPIRING_SOON: { color: 'yellow', label: 'Sắp hết hạn' },
  EXPIRED: { color: 'red', label: 'Hết hạn' },
  LOCKED: { color: 'gray', label: 'Tạm khóa' },
}

function DetailField({ icon: Icon, label, value, fullWidth = false }) {
  return (
    <div className={`rounded-lg border border-gray-100 bg-gray-50/70 p-3 ${fullWidth ? 'sm:col-span-2' : ''}`}>
      <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
        {Icon && <Icon size={14} className="text-primary-500" />}
        <span>{label}</span>
      </div>
      <p className="mt-1 text-sm font-medium text-gray-900 whitespace-pre-wrap break-words">
        {value || '—'}
      </p>
    </div>
  )
}

function MemberDetailModal({ open, onClose, member, onEdit }) {
  const { data: memberDetail, isFetching } = useMemberQuery(member?.id, {
    enabled: open && Boolean(member?.id),
  })

  if (!member) return null

  const detail = memberDetail ? { ...member, ...memberDetail } : member
  const badge = STATUS_BADGE[detail.status] || STATUS_BADGE.ACTIVE
  const genderLabel = normalizeMemberGender(detail.gender)
  const healthNote = extractMemberHealthNote(detail)
  const subscriptions = Array.isArray(detail.subscriptions)
    ? detail.subscriptions
    : Array.isArray(detail.membershipHistory)
      ? detail.membershipHistory
      : []

  return (
    <Modal open={open} onClose={onClose} title="Chi tiết hội viên" size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
          <div className="flex items-center gap-3">
            {detail.avatar ? (
              <img
                src={detail.avatar}
                alt={detail.name}
                className="h-12 w-12 rounded-full object-cover ring-2 ring-primary-100"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-100 text-lg font-bold text-primary-700">
                {detail.name ? detail.name.charAt(0).toUpperCase() : 'H'}
              </div>
            )}
            <div>
              <h3 className="text-base font-bold text-gray-900">{detail.name}</h3>
              <p className="text-xs font-mono text-gray-500">Mã hội viên: {detail.code || '—'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isFetching && <span className="text-xs text-gray-400">Đang đồng bộ...</span>}
            <Badge color={badge.color}>{badge.label}</Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <DetailField icon={Phone} label="Số điện thoại" value={detail.phone} />
          <DetailField icon={Mail} label="Email" value={detail.email} />
          <DetailField icon={Calendar} label="Ngày sinh" value={formatDate(detail.dob)} />
          <DetailField icon={User} label="Giới tính" value={genderLabel} />
          <DetailField icon={Calendar} label="Ngày tham gia" value={formatDate(detail.joinDate)} />
          <DetailField
            icon={CreditCard}
            label="Gói tập hiện tại"
            value={
              detail.membershipName
                ? `${detail.membershipName}${detail.expiryDate ? ` (Hết hạn: ${formatDate(detail.expiryDate)})` : ''}`
                : 'Chưa đăng ký gói tập'
            }
          />
          <DetailField icon={MapPin} label="Địa chỉ" value={detail.address} fullWidth />
          <DetailField icon={HeartPulse} label="Ghi chú sức khỏe" value={healthNote} fullWidth />
        </div>

        {subscriptions.length > 0 && (
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
              Lịch sử gói tập ({subscriptions.length})
            </h4>
            <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
              {subscriptions.map((sub, idx) => (
                <div
                  key={sub.id || `${sub.membershipId}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-gray-100 bg-white px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-gray-800">{sub.membershipName || `Gói #${sub.membershipId}`}</p>
                    <p className="text-gray-500">
                      {formatDate(sub.startDate)} → {formatDate(sub.endDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    {sub.paidPrice !== undefined && sub.paidPrice !== null && (
                      <p className="font-semibold text-primary-600">{formatCurrency(sub.paidPrice)}</p>
                    )}
                    <span className="text-[11px] text-gray-500">{sub.status || 'ACTIVE'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          {onEdit && (
            <Button
              type="button"
              icon={Pencil}
              onClick={() => {
                onClose()
                onEdit(detail)
              }}
            >
              Chỉnh sửa
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}

export default MemberDetailModal
