
import PetugasLayout from './PetugasLayout'
import PetugasAssignmentList from './PetugasAssignmentList'

export default function TugasSelesaiPetugas() {
  return (
    <PetugasLayout
      title="Tugas Selesai"
      subtitle="Lihat riwayat semua laporan yang telah berhasil kamu selesaikan."
    >
      <PetugasAssignmentList bucket="completed" />
    </PetugasLayout>
  )
}
