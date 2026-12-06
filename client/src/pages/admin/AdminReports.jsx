import { useEffect, useRef, useState } from 'react';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ListRow from '../../components/ui/ListRow';
import PageHeader from '../../components/ui/PageHeader';
import FilterPills from '../../components/ui/FilterPills';
import SearchInput from '../../components/ui/SearchInput';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import {
  REPORT_STATUSES,
  REPORT_STATUS_FILTERS,
  REPORT_STATUS_FILTER_TO_API,
  API_TO_FAULT_TYPE,
} from '../../constants/statuses';
import { formatReportsCount } from '../../utils/arabic';
import useApiResource from '../../hooks/useApiResource';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { fetchReports } from '../../services/reports';

function summaryOf(report) {
  const typeLabel = API_TO_FAULT_TYPE[report.type] || report.type;
  return `${typeLabel} - ${report.location}`;
}

export default function AdminReports() {
  const [filter, setFilter] = useState('الكل');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput).trim();

  const { loading, error, data, retry } = useApiResource(({ signal }) =>
    fetchReports({ status: REPORT_STATUS_FILTER_TO_API[filter], search, signal })
  );

  const visible = data?.reports || [];
  const count = data?.total ?? visible.length;
  const isSearching = search.length > 0;

  const firstSearch = useRef(true);
  useEffect(() => {
    if (firstSearch.current) {
      firstSearch.current = false;
      return;
    }
    retry();
  }, [search, retry]);

  function changeFilter(option) {
    if (option === filter) return;
    setFilter(option);
    retry();
  }

  return (
    <>
      <PageHeader title="قائمة البلاغات" subtitle="كل البلاغات الواردة من الطلاب" />

      <FilterPills
        options={REPORT_STATUS_FILTERS}
        value={filter}
        onChange={changeFilter}
        className="mb-6"
      />

      <SearchInput
        value={searchInput}
        onChange={setSearchInput}
        placeholder="ابحث باسم الطالب أو الموقع أو الوصف..."
        className="mb-6 max-w-xl"
      />

      <CardSection title={formatReportsCount(count)} className="pb-8 pt-6">
        {loading && <LoadingState label="جارٍ تحميل البلاغات..." />}
        {error && <ErrorState message={error} onRetry={retry} />}
        {!loading && !error && visible.length === 0 && (
          <EmptyState
            message={isSearching ? 'لا توجد نتائج مطابقة لبحثك' : 'لا توجد بلاغات بهذه الحالة'}
          />
        )}

        {!loading &&
          !error &&
          visible.length > 0 &&
          visible.map((report) => (
            <ListRow key={report.id} to={`/admin/reports/${report.id}`}>
              <span className="text-base text-content">
                {report.studentName} - {summaryOf(report)}
              </span>
              <Badge tone={REPORT_STATUSES[report.status].tone}>
                {REPORT_STATUSES[report.status].label}
              </Badge>
            </ListRow>
          ))}
      </CardSection>
    </>
  );
}
