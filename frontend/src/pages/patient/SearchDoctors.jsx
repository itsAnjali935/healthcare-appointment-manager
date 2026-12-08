import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';
import EmptyState from '../../components/ui/EmptyState';
import { IconStethoscope, IconArrowRight } from '../../components/ui/Icons';
import { DAY_SHORT } from '../../utils/formatters';

export default function SearchDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [specialisations, setSpecialisations] = useState([]);
  const [search, setSearch] = useState('');
  const [specFilter, setSpecFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [filtering, setFiltering] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadDoctors();
    }, 250);
    return () => clearTimeout(timer);
  }, [search, specFilter]);

  const loadInitialData = async () => {
    try {
      const [docRes, specRes] = await Promise.all([
        api.get('/doctors'),
        api.get('/doctors/specialisations').catch(() => ({ data: [] })),
      ]);
      setDoctors(docRes.data.doctors || []);
      setSpecialisations(Array.isArray(specRes.data) ? specRes.data : []);
    } catch (err) {
      console.error('Failed to load doctors:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadDoctors = async () => {
    setFiltering(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (specFilter) params.set('specialisation', specFilter);
      const { data } = await api.get(`/doctors?${params}`);
      setDoctors(data.doctors || []);
    } catch (err) {
      console.error('Doctor search error:', err);
    } finally {
      setFiltering(false);
    }
  };

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Doctor Directory</h1>
        <p>Browse active clinicians by name or medical specialisation</p>
      </div>

      <div className="page-content">
        <div className="search-bar">
          <input
            className="input"
            aria-label="Search doctors by name"
            placeholder="Search by doctor name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="input"
            aria-label="Filter by specialisation"
            style={{ maxWidth: 240 }}
            value={specFilter}
            onChange={(e) => setSpecFilter(e.target.value)}
          >
            <option value="">All Specialisations</option>
            {specialisations.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
          </select>
          {(search || specFilter) && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSearch('');
                setSpecFilter('');
              }}
            >
              Clear
            </button>
          )}
        </div>

        {filtering && doctors.length === 0 ? (
          <div className="loader"><div className="spinner" /></div>
        ) : doctors.length === 0 ? (
          <EmptyState
            icon={<IconStethoscope size={20} />}
            title="No doctors match your search"
            description="Try clearing the filters or searching a different specialisation."
          />
        ) : (
          <div className="cards-grid">
            {doctors.map((doc) => {
              const bioText = doc.bio || '';
              const shortBio = bioText.length > 130 ? `${bioText.slice(0, 130)}...` : bioText;
              const initials = `${doc.user?.firstName?.[0] || ''}${doc.user?.lastName?.[0] || ''}`.toUpperCase();

              return (
                <div className="doctor-card" key={doc.id}>
                  <div>
                    <div className="doctor-header">
                      <div className="doctor-avatar">{initials}</div>
                      <div>
                        <div className="doctor-name">
                          Dr. {doc.user?.firstName} {doc.user?.lastName}
                        </div>
                        <div className="doctor-spec">{doc.specialisation?.name}</div>
                      </div>
                    </div>

                    {shortBio && (
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14, lineHeight: 1.5 }}>
                        {shortBio}
                      </p>
                    )}

                    {doc.workingHours?.length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
                        {doc.workingHours.map((wh) => (
                          <span key={wh.id} className="badge badge-neutral" style={{ fontSize: 11 }}>
                            {DAY_SHORT[wh.dayOfWeek]} {wh.startTime}–{wh.endTime}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => navigate(`/patient/book/${doc.id}`)}
                  >
                    Book Appointment <IconArrowRight size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
