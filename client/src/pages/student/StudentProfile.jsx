import PageHeader from '../../components/ui/PageHeader';
import ProfilePanel from '../../components/profile/ProfilePanel';

export default function StudentProfile() {
  return (
    <>
      <PageHeader title="الملف الشخصي" subtitle="بياناتك الشخصية وبيانات حسابك" />
      <ProfilePanel />
    </>
  );
}
