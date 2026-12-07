import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../src/services/reports', () => ({
  createReport: vi.fn(),
}));

import CreateReport from '../src/pages/student/CreateReport';
import { ToastProvider } from '../src/components/ui/Toast';
import { createReport } from '../src/services/reports';
import { validateReportForm } from '../src/utils/validation';

const SUCCESS_MSG = 'تم إرسال البلاغ بنجاح وسيتم مراجعته قريباً';
const SERVER_ERROR_MSG = 'حدث خطأ في الخادم. حاول مرة أخرى لاحقاً';
const SUBMIT_LABEL = 'إرسال البلاغ';
const LOADING_LABEL = 'جارٍ إرسال البلاغ...';
const LOCATION_PLACEHOLDER = 'المبنى A - قاعة 3';
const DESCRIPTION_LABEL = 'وصف المشكلة';
const PREVIEW_ALT = 'معاينة صورة العطل';
const OTHER_PILL = 'أخرى';
const OTHER_LABEL = 'نص العطل الآخر';
const OTHER_PLACEHOLDER = 'مثال: سخان مياه';
const OTHER_TEXT = 'سخان مياه بالدور الثاني';
const MISSING_OTHER_MSG = 'الرجاء إدخال نص العطل الآخر';
const OTHER_FORBIDDEN_MSG = 'نص العطل الآخر يُسمح فقط مع نوع "أخرى"';

function makeImageFile(name = 'fault.jpg', type = 'image/jpeg') {
  return new File(['fake-image-bytes'], name, { type });
}

function renderPage() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/student/reports/new']}>
        <Routes>
          <Route path="/student/reports/new" element={<CreateReport />} />
          <Route path="/student/reports" element={<div>REPORTS_LIST</div>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

function selectImage(container, file = makeImageFile()) {
  const fileInput = container.querySelector('input[type="file"]');
  fireEvent.change(fileInput, { target: { files: [file] } });
}

function fillValidForm(
  container,
  { location = LOCATION_PLACEHOLDER, description = 'وصف كافٍ للاختبار' } = {}
) {
  fireEvent.change(screen.getByPlaceholderText(LOCATION_PLACEHOLDER), {
    target: { value: location },
  });
  fireEvent.change(screen.getByLabelText(DESCRIPTION_LABEL), {
    target: { value: description },
  });
  selectImage(container);
}

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:mock-preview');
  globalThis.URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('CreateReport F1-F8', () => {
  it('F1: الصفحة تعرض العنوان وأنواع العطل والحقول وزر الإرسال وزر الإلغاء', () => {
    const { container } = renderPage();

    expect(screen.getByRole('heading', { name: 'إنشاء بلاغ عطل' })).toBeTruthy();
    expect(screen.getByText('سجل المشكلة وسنتابعها معك')).toBeTruthy();

    for (const name of ['كهرباء', 'تكييف', 'أثاث', 'إنترنت', OTHER_PILL]) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    expect(screen.getByRole('button', { name: 'تكييف' }).getAttribute('aria-pressed')).toBe(
      'true'
    );

    expect(screen.getByPlaceholderText(LOCATION_PLACEHOLDER)).toBeTruthy();
    expect(screen.getByLabelText(DESCRIPTION_LABEL)).toBeTruthy();

    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).toBeTruthy();
    expect(fileInput.getAttribute('accept')).toBe('image/jpeg,image/png');

    expect(screen.getByRole('button', { name: SUBMIT_LABEL })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'إلغاء' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(createReport).not.toHaveBeenCalled();
  });

  it('F2: إرسال النموذج فارغاً يعرض خطأين ولا يستدبي createReport، ثم الإرسال بدون صورة ينجح', async () => {
    vi.useFakeTimers();
    createReport.mockResolvedValue({ id: 98, status: 'new' });
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    expect(screen.getByText('الرجاء إدخال مكان العطل')).toBeTruthy();
    expect(screen.getByText('الرجاء إدخال وصف المشكلة')).toBeTruthy();
    expect(screen.queryByText(SUCCESS_MSG)).toBeNull();
    expect(createReport).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText(LOCATION_PLACEHOLDER), {
      target: { value: LOCATION_PLACEHOLDER },
    });
    fireEvent.change(screen.getByPlaceholderText('اشرح المشكلة بالتفصيل'), {
      target: { value: 'وصف كافٍ للاختبار' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText(SUCCESS_MSG)).toBeTruthy();
    expect(createReport).toHaveBeenCalledTimes(1);

    const formData = createReport.mock.calls[0][0];
    expect(formData.get('image')).toBeNull();
    expect(formData.get('location')).toBe(LOCATION_PLACEHOLDER);
    expect(formData.get('description')).toBe('وصف كافٍ للاختبار');

    expect(screen.queryByText('REPORTS_LIST')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(screen.getByText('REPORTS_LIST')).toBeTruthy();
  });

  it('F3: تغيير نوع العطل يحافظ على القيم والصورة المحددة', () => {
    const { container } = renderPage();
    fillValidForm(container, {
      location: 'المبنى B - قاعة 5',
      description: 'وصف المشكلة المحفوظ',
    });

    fireEvent.click(screen.getByRole('button', { name: 'كهرباء' }));

    expect(screen.getByPlaceholderText(LOCATION_PLACEHOLDER).value).toBe(
      'المبنى B - قاعة 5'
    );
    expect(screen.getByLabelText(DESCRIPTION_LABEL).value).toBe('وصف المشكلة المحفوظ');
    expect(screen.getByAltText(PREVIEW_ALT)).toBeTruthy();
    expect(screen.getByText('fault.jpg')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'كهرباء' }).getAttribute('aria-pressed')).toBe(
      'true'
    );
    expect(screen.getByRole('button', { name: 'تكييف' }).getAttribute('aria-pressed')).toBe(
      'false'
    );
    expect(createReport).not.toHaveBeenCalled();
  });

  it('F4: اختيار صورة صالح يعرض المعاينة، وإزالتها تزيلها، وملف بنوع مرفوض يظهر خطأ', () => {
    const { container } = renderPage();

    selectImage(container, makeImageFile('fault.jpg', 'image/jpeg'));
    expect(screen.getByAltText(PREVIEW_ALT)).toBeTruthy();
    expect(screen.getByText('fault.jpg')).toBeTruthy();
    expect(screen.getByText('تغيير الصورة')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'إزالة الصورة' }));
    expect(screen.queryByAltText(PREVIEW_ALT)).toBeNull();
    expect(screen.getByText('اضغط لرفع صورة')).toBeTruthy();

    selectImage(container, makeImageFile('notes.txt', 'text/plain'));
    expect(screen.getByText('يجب أن تكون الصورة بصيغة JPG أو PNG فقط')).toBeTruthy();
    expect(screen.queryByAltText(PREVIEW_ALT)).toBeNull();
    expect(createReport).not.toHaveBeenCalled();
  });

  it('F5: أثناء الإرسال يظهر زر التحميل المعطل ولا تظهر رسالة نجاح أو خطأ', () => {
    createReport.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    fillValidForm(container);

    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    const loadingButton = screen.getByRole('button', { name: LOADING_LABEL });
    expect(loadingButton.disabled).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(createReport).toHaveBeenCalledTimes(1);
  });

  it('F6: إرسال النموذج مرتين متتاليتين يستدعي createReport مرة واحدة فقط', () => {
    createReport.mockReturnValue(new Promise(() => {}));
    const { container } = renderPage();
    fillValidForm(container);

    const form = container.querySelector('form');
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(createReport).toHaveBeenCalledTimes(1);
  });

  it('F7: النجاح يعرض رسالة النجاح ويعيد تعيين النموذج ويرسل الحمولة الصحيحة ثم ينتقل بعد 1200ms', async () => {
    vi.useFakeTimers();
    createReport.mockResolvedValue({ id: 99, status: 'new' });
    const { container } = renderPage();
    fillValidForm(container, {
      location: `  ${LOCATION_PLACEHOLDER}  `,
      description: '  وصف كافٍ للاختبار  ',
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText(SUCCESS_MSG)).toBeTruthy();
    expect(screen.getByPlaceholderText(LOCATION_PLACEHOLDER).value).toBe('');
    expect(screen.getByLabelText(DESCRIPTION_LABEL).value).toBe('');
    expect(screen.queryByAltText(PREVIEW_ALT)).toBeNull();
    expect(screen.getByText('اضغط لرفع صورة')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'تكييف' }).getAttribute('aria-pressed')).toBe(
      'true'
    );

    expect(createReport).toHaveBeenCalledTimes(1);
    const formData = createReport.mock.calls[0][0];
    expect(formData.get('type')).toBe('ac');
    expect(formData.get('location')).toBe(LOCATION_PLACEHOLDER);
    expect(formData.get('description')).toBe('وصف كافٍ للاختبار');
    expect(formData.get('image')).toBeTruthy();
    expect(formData.get('image').name).toBe('fault.jpg');

    expect(screen.queryByText('REPORTS_LIST')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(screen.getByText('REPORTS_LIST')).toBeTruthy();
  });

  it('F8: الفشل يعرض رسالة الخطأ ويحافظ على البيانات ولا ينقل بعد 1200ms', async () => {
    vi.useFakeTimers();
    createReport.mockRejectedValue({ response: { status: 500 } });
    const { container } = renderPage();
    fillValidForm(container, {
      location: 'المبنى C - قاعة 9',
      description: 'وصف يبقى بعد الفشل',
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText(SERVER_ERROR_MSG)).toBeTruthy();
    expect(screen.queryByText(SUCCESS_MSG)).toBeNull();
    expect(screen.getByPlaceholderText(LOCATION_PLACEHOLDER).value).toBe(
      'المبنى C - قاعة 9'
    );
    expect(screen.getByLabelText(DESCRIPTION_LABEL).value).toBe('وصف يبقى بعد الفشل');
    expect(screen.getByAltText(PREVIEW_ALT)).toBeTruthy();

    const retryButton = screen.getByRole('button', { name: SUBMIT_LABEL });
    expect(retryButton.disabled).toBe(false);

    expect(createReport).toHaveBeenCalledTimes(1);
    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(screen.queryByText('REPORTS_LIST')).toBeNull();
  });

  it('F9: حقل النص لا يظهر إلا مع أخرى، ويختفي ويتصفّر عند تغيير النوع', () => {
    renderPage();

    expect(screen.queryByLabelText(OTHER_LABEL)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: OTHER_PILL }));
    const field = screen.getByLabelText(OTHER_LABEL);
    expect(field).toBeTruthy();
    expect(field.getAttribute('placeholder')).toBe(OTHER_PLACEHOLDER);
    expect(screen.getByRole('button', { name: OTHER_PILL }).getAttribute('aria-pressed')).toBe(
      'true'
    );

    fireEvent.change(field, { target: { value: OTHER_TEXT } });
    expect(screen.getByLabelText(OTHER_LABEL).value).toBe(OTHER_TEXT);

    fireEvent.click(screen.getByRole('button', { name: 'كهرباء' }));
    expect(screen.queryByLabelText(OTHER_LABEL)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: OTHER_PILL }));
    expect(screen.getByLabelText(OTHER_LABEL).value).toBe('');
    expect(createReport).not.toHaveBeenCalled();
  });

  it('F10: إرسال بنوع أخرى بدون نص يعرض الخطأ ولا يستدعي createReport', () => {
    const { container } = renderPage();
    fireEvent.click(screen.getByRole('button', { name: OTHER_PILL }));
    fillValidForm(container);

    fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));

    expect(screen.getByText(MISSING_OTHER_MSG)).toBeTruthy();
    expect(screen.queryByText(SUCCESS_MSG)).toBeNull();
    expect(createReport).not.toHaveBeenCalled();
  });

  it('F11: إرسال بنوع أخرى مع نص يرسل type=other و otherText مقصوصاً ويعيد الضبط بعد النجاح', async () => {
    vi.useFakeTimers();
    createReport.mockResolvedValue({ id: 100, status: 'new' });
    const { container } = renderPage();

    fireEvent.click(screen.getByRole('button', { name: OTHER_PILL }));
    fillValidForm(container);
    fireEvent.change(screen.getByLabelText(OTHER_LABEL), {
      target: { value: `  ${OTHER_TEXT}  ` },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: SUBMIT_LABEL }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByText(SUCCESS_MSG)).toBeTruthy();
    expect(createReport).toHaveBeenCalledTimes(1);

    const formData = createReport.mock.calls[0][0];
    expect(formData.get('type')).toBe('other');
    expect(formData.get('otherText')).toBe(OTHER_TEXT);
    expect(formData.get('location')).toBe(LOCATION_PLACEHOLDER);
    expect(formData.get('image')).toBeTruthy();

    expect(screen.queryByLabelText(OTHER_LABEL)).toBeNull();
    expect(screen.getByRole('button', { name: 'تكييف' }).getAttribute('aria-pressed')).toBe(
      'true'
    );
    expect(screen.getByLabelText(DESCRIPTION_LABEL).value).toBe('');

    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(screen.getByText('REPORTS_LIST')).toBeTruthy();
  });

  it('F12: validateReportForm — النص مطلوب مع other ومرفوض مع باقي الأنواع', () => {
    const image = new File(['fake-image-bytes'], 'fault.jpg', { type: 'image/jpeg' });
    const base = {
      location: 'المبنى A - قاعة 3',
      description: 'وصف كافٍ للاختبار',
      image,
    };

    const missingOther = validateReportForm({ ...base, type: 'other', otherText: '' });
    expect(missingOther.otherText).toBe(MISSING_OTHER_MSG);

    const blankOther = validateReportForm({ ...base, type: 'other', otherText: '   ' });
    expect(blankOther.otherText).toBe(MISSING_OTHER_MSG);

    const validOther = validateReportForm({ ...base, type: 'other', otherText: OTHER_TEXT });
    expect(validOther.otherText).toBeUndefined();
    expect(Object.keys(validOther)).toHaveLength(0);

    const normalWithText = validateReportForm({
      ...base,
      type: 'electricity',
      otherText: OTHER_TEXT,
    });
    expect(normalWithText.otherText).toBe(OTHER_FORBIDDEN_MSG);

    const normalWithoutText = validateReportForm({ ...base, type: 'ac' });
    expect(normalWithoutText.otherText).toBeUndefined();
    expect(Object.keys(normalWithoutText)).toHaveLength(0);
  });
});
