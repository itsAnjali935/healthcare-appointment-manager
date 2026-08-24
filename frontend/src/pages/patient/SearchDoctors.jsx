import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/client';

export default function SearchDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [specialisations, setSpecialisations] = useState([]);
  const [search, setSearch] = useState('');
  const [specFilter, setSpecFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => loadDoctors(), 300);
    return () => clearTimeout(timer);
  }, [search, specFilter]);

  const loadData = async () => {
    try {
      const [docRes, specRes] = await Promise.all([
        api.get('/doctors'),
        api.get('/admin/specialisations').catch(() => ({ data: [] })),
      ]);
      setDoctors(docRes.data.doctors || []);
      setSpecialisations(Array.isArray(specRes.data) ? specRes.data : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const loadDoctors = async () => {
    try {
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (specFilter) params.set('specialisation', specFilter);
      const { data } = await api.get(`/doctors?${params}`);
      setDoctors(data.doctors || []);
    } catch (err) {
      console.error(err);
    }
  };

  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  if (loading) return <div className="loader"><div className="spinner" /></div>;

  return (
    <>
      <div className="page-header">
        <h1>Find a Doctor 🔍</h1>
        <p>Search by name or specialisation and book your appointment</p>
      </div>
      <div className="page-content">
        <div className="search-bar">
          <input
            className="input" placeholder="Search by doctor name..."
            value={search} onChange={(e) => setSearch(e.target.value)}
          />
          <select className="input" style={{ maxWidth: 220 }} value={specFilter} onChange={(e) => setSpecFilter(e.target.value)}>
            <option value="">All Specialisations</option>
            {specialisations.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
        </div>

        {doctors.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🩺</div>
            <h3>No doctors found</h3>
            <p>Try adjusting your search criteria</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {doctors.map((doc) => (
              <div className="doctor-card" key={doc.id} onClick={() => navigate(`/patient/book/${doc.id}`)}>
                <div className="doctor-header">
                  <div className="doctor-avatar">
                    {doc.user?.firstName?.[0]}{doc.user?.lastName?.[0]}
                  </div>
                  <div>
                    <div className="doctor-name">Dr. {doc.user?.firstName} {doc.user?.lastName}</div>
                    <div className="doctor-spec">{doc.specialisation?.name}</div>
                  </div>
                </div>
                {doc.bio && <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.5 }}>{doc.bio.slice(0, 120)}...</p>}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {doc.workingHours?.map((wh) => (
                    <span key={wh.id} className="badge badge-info" style={{ fontSize: 11 }}>
                      {dayNames[wh.dayOfWeek]} {wh.startTime}-{wh.endTime}
                    </span>
                  ))}
                </div>
                <button className="btn btn-primary btn-sm" style={{ marginTop: 16, width: '100%' }}>
                  Book Appointment →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
