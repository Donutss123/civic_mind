
import PetugasLayout from './PetugasLayout'
import PetugasAssignmentList from './PetugasAssignmentList'

export default function DaftarTugasPetugas() {
  return (
    <PetugasLayout
      title="Daftar Tugas"
      subtitle="Kelola seluruh laporan yang sudah kamu terima dan masih dalam proses pengerjaan."
    >
      <PetugasAssignmentList bucket="active" />
    </PetugasLayout>
  )
}
