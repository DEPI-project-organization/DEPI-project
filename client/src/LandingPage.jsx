import { useEffect } from 'react';
import Card from '../components/ui/Card';
import LinkButton from '../components/ui/LinkButton';
import ThemeToggle, { readMode } from '../components/ui/ThemeToggle';

const PORTAL_NAME = 'بوابة خدمات الجامعة';
const YEAR = new Date().getFullYear();

const FEATURES = [
  {
    title: 'بلاغات الصيانة',
    text: 'ابلغ عن أي عطل في القاعات أو المعامل، وأرفق صورة لو حبيت، وتابع حالته من جديد إلى قيد التنفيذ إلى تم.',
    path: 'M12 9v4m0 4h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z',
  },
  {
    title: 'حجز القاعات',
    text: 'شوف القاعات المتاحة وسعتها ومواصفاتها، اختار الميعاد المناسب، واحجز في ثواني.',
    path: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  },
  {
    title: 'لوحة الإعلانات',
    text: 'قرارات وفعاليات ومفقودات الجامعة في مكان واحد، مع بحث وفلترة يوصّلوك للي محتاجه بسرعة.',
    path: 'M11 5 6 9H2v6h4l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',
  },
  {
    title: 'الإشعارات',
    text: 'أي تغيير على بلاغك أو حجزك بيوصلك إشعار على طول، من غير ما تدور وتتأكد بنفسك.',
    path: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  },
];

const STEPS = [
  { title: 'سجّل حسابك', text: 'حساب طالب في دقيقة وبس.' },
  { title: 'قدّم طلبك', text: 'بلاغ أو حجز قاعة أو إعلان، اختر اللي محتاجه.' },
  { title: 'تابع لحد ما يتحل', text: 'شوف حالة طلبك خطوة بخطوة لحد ما يخلص.' },
];

function FeatureIcon({ path }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

export default function LandingPage() {
  useEffect(() => {
    document.documentElement.setAttribute('data-mode', readMode());
  }, []);

  return (
    <div data-theme="student" className="min-h-screen bg-bg">
      <header className="border-b border-line-soft bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-control bg-primary text-lg font-extrabold text-white">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h.01M9 13h.01M9 17h.01M15 9h.01M15 13h.01M15 17h.01" />
              </svg>
            </span>
            <p className="text-base font-bold text-content">{PORTAL_NAME}</p>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle compact />
            <LinkButton to="/login" variant="secondary" className="shrink-0">
              تسجيل الدخول
            </LinkButton>
            <LinkButton to="/register" className="shrink-0">
              إنشاء حساب
            </LinkButton>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-6 pt-12 text-center md:pt-16">
          <h1 className="text-3xl font-extrabold leading-snug text-content md:text-5xl">
            {PORTAL_NAME}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-content-muted">
            ابلغ عن الأعطال، احجز القاعات، وتابع إعلانات وإشعارات كليتك، من غير ما تحتاج تروح
            لمكتب حد.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <LinkButton to="/register">ابدأ الآن</LinkButton>
            <LinkButton to="/login" variant="secondary">
              تسجيل الدخول
            </LinkButton>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-6 pt-12">
          <h2 className="mb-7 text-center text-2xl font-bold text-content">
            إيه اللي تقدر تعمله من هنا
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => (
              <Card key={feature.title} className="p-6">
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-control border border-line bg-bg text-primary">
                  <FeatureIcon path={feature.path} />
                </span>
                <h3 className="mb-2 text-base font-bold text-content">{feature.title}</h3>
                <p className="text-sm leading-7 text-content-muted">{feature.text}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-6 pb-14 pt-8">
          <h2 className="mb-7 text-center text-2xl font-bold text-content">إزاي تستخدمها</h2>
          <ol className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title}>
                <Card className="h-full p-6 text-center">
                  <span className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-badge bg-primary text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <h3 className="mb-2 text-base font-bold text-content">{step.title}</h3>
                  <p className="text-sm leading-7 text-content-muted">{step.text}</p>
                </Card>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="border-t border-line-soft bg-surface py-6 text-center text-sm text-content-muted">
        {PORTAL_NAME} © {YEAR}
      </footer>
    </div>
  );
}
