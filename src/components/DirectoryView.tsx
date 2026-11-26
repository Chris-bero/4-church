import React, { useMemo, useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  UserCheck,
  UserX,
  Layers,
  Users,
  Sparkles,
} from 'lucide-react';
import { useAppData } from '../context/AppDataContext';
import type { ClassItem, Servant } from '../types';

type DirectorySubTab = 'classes' | 'servants';

interface ConfirmDeleteState {
  type: 'class' | 'servant';
  id: string;
  label: string;
  warning?: string;
}

interface DirectoryViewProps {
  onOpenServantProfile: (servantId: string) => void;
}

export function DirectoryView({ onOpenServantProfile }: DirectoryViewProps) {
  const {
    classes,
    servants,
    addClass,
    seedDefaultGrade4Classes,
    updateClass,
    deleteClass,
    addServant,
    updateServant,
    toggleServantActive,
    deleteServant,
  } = useAppData();

  const [subTab, setSubTab] = useState<DirectorySubTab>('classes');
  const [confirmDelete, setConfirmDelete] = useState<ConfirmDeleteState | null>(null);
  const [seedingClasses, setSeedingClasses] = useState(false);

  const handleSeedGrade4Classes = async () => {
    setSeedingClasses(true);
    try {
      await seedDefaultGrade4Classes();
    } finally {
      setSeedingClasses(false);
    }
  };

  // --- Classes State ---
  const [newClassName, setNewClassName] = useState('');
  const [newClassOrder, setNewClassOrder] = useState<string>('');
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [editClassName, setEditClassName] = useState('');
  const [editClassOrder, setEditClassOrder] = useState<string>('1');

  // --- Servants State ---
  const [servantClassFilter, setServantClassFilter] = useState<string>('all');
  const [newServantName, setNewServantName] = useState('');
  const [newServantClassId, setNewServantClassId] = useState('');
  const [newServantPhone, setNewServantPhone] = useState('');
  const [editingServantId, setEditingServantId] = useState<string | null>(null);
  const [editServantName, setEditServantName] = useState('');
  const [editServantClassId, setEditServantClassId] = useState('');
  const [editServantPhone, setEditServantPhone] = useState('');
  const [editServantActive, setEditServantActive] = useState(true);

  const classMap = useMemo(() => {
    const map = new Map<string, string>();
    classes.forEach((c) => map.set(c.id, c.name));
    return map;
  }, [classes]);

  const effectiveNewServantClassId = newServantClassId || classes[0]?.id || '';

  const filteredServants = useMemo(() => {
    if (servantClassFilter === 'all') return servants;
    return servants.filter((s) => s.classId === servantClassFilter);
  }, [servants, servantClassFilter]);

  // --- Handlers ---
  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    const orderNum =
      newClassOrder.trim() === '' ? classes.length + 1 : Number(newClassOrder);
    await addClass(newClassName, orderNum);
    setNewClassName('');
    setNewClassOrder('');
  };

  const startEditClass = (cls: ClassItem) => {
    setEditingClassId(cls.id);
    setEditClassName(cls.name);
    setEditClassOrder(String(cls.order));
  };

  const handleSaveClassEdit = async (id: string) => {
    if (!editClassName.trim()) return;
    await updateClass(id, editClassName, Number(editClassOrder) || 0);
    setEditingClassId(null);
  };

  const handleAddServant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServantName.trim() || !effectiveNewServantClassId) return;
    await addServant({
      name: newServantName,
      classId: effectiveNewServantClassId,
      phone: newServantPhone,
    });
    setNewServantName('');
    setNewServantPhone('');
  };

  const startEditServant = (srv: Servant) => {
    setEditingServantId(srv.id);
    setEditServantName(srv.name);
    setEditServantClassId(srv.classId);
    setEditServantPhone(srv.phone);
    setEditServantActive(srv.active);
  };

  const handleSaveServantEdit = async (id: string) => {
    if (!editServantName.trim() || !editServantClassId) return;
    await updateServant(id, {
      name: editServantName,
      classId: editServantClassId,
      phone: editServantPhone,
      active: editServantActive,
    });
    setEditingServantId(null);
  };

  const executeConfirmedDelete = async () => {
    if (!confirmDelete) return;
    if (confirmDelete.type === 'class') {
      await deleteClass(confirmDelete.id);
    } else {
      await deleteServant(confirmDelete.id);
    }
    setConfirmDelete(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1e293b]">الفصول والخدام</h1>
        <p className="text-sm text-slate-500 mt-1">
          إدارة فصول رابعة ابتدائي وتوزيع الخدام المسؤولين وتحديث أرقام التواصل
        </p>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="grid grid-cols-2 sm:inline-flex gap-1.5 p-1 bg-slate-200/70 rounded-2xl w-full sm:w-auto">
        <button
          type="button"
          onClick={() => setSubTab('classes')}
          className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'classes'
              ? 'bg-white text-[#1e293b] shadow-xs'
              : 'text-slate-600 hover:text-[#1e293b]'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">الفصول ({classes.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('servants')}
          className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'servants'
              ? 'bg-white text-[#1e293b] shadow-xs'
              : 'text-slate-600 hover:text-[#1e293b]'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span className="tabular-nums">الخدام ({servants.length})</span>
        </button>
      </div>

      {/* ===================== SUB-TAB 1: CLASSES ===================== */}
      {subTab === 'classes' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddClass}
            className="bg-white border border-[#e2e8f0] rounded-2xl p-5 flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <label
                htmlFor="new-class-name"
                className="block text-xs font-semibold text-slate-700"
              >
                اسم الفصل الجديد
              </label>
              <input
                id="new-class-name"
                type="text"
                maxLength={80}
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="مثال: فصل رابعة أول"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
              />
            </div>

            <div className="w-full sm:w-28 space-y-1.5">
              <label
                htmlFor="new-class-order"
                className="block text-xs font-semibold text-slate-700"
              >
                الترتيب
              </label>
              <input
                id="new-class-order"
                type="number"
                min={0}
                max={1000}
                value={newClassOrder}
                onChange={(e) => setNewClassOrder(e.target.value)}
                placeholder={String(classes.length + 1)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-[#1e293b] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
              />
            </div>

            <button
              type="submit"
              disabled={!newClassName.trim()}
              className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#115e59] disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة فصل</span>
            </button>
          </form>

          <div className="bg-white border border-[#e2e8f0] rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {classes.length === 0 ? (
              <div className="p-8 text-center space-y-4">
                <p className="text-sm text-slate-500">
                  لم يتم إضافة أي فصول بعد. يمكنك إضافتها يدوياً بالأعلى أو بضغطة واحدة الآن.
                </p>
                <button
                  type="button"
                  disabled={seedingClasses}
                  onClick={() => void handleSeedGrade4Classes()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-bold hover:bg-[#115e59] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    {seedingClasses
                      ? 'جارٍ إضافة الفصول...'
                      : 'إضافة فصول رابعة ابتدائي الـ 5 تلقائيًا'}
                  </span>
                </button>
              </div>
            ) : (
              classes.map((cls) => {
                const srvCount = servants.filter((s) => s.classId === cls.id).length;
                const isEditing = editingClassId === cls.id;

                return (
                  <div
                    key={cls.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    {isEditing ? (
                      <div className="flex-1 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          maxLength={80}
                          value={editClassName}
                          onChange={(e) => setEditClassName(e.target.value)}
                          className="flex-1 min-w-[180px] min-h-[44px] px-3 rounded-xl border border-[#0f766e] text-sm text-[#1e293b] focus:outline-none"
                        />
                        <input
                          type="number"
                          min={0}
                          max={1000}
                          value={editClassOrder}
                          onChange={(e) => setEditClassOrder(e.target.value)}
                          className="w-20 min-h-[44px] px-2.5 rounded-xl border border-slate-300 text-sm tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSaveClassEdit(cls.id)}
                          aria-label="حفظ"
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-emerald-600 text-white inline-flex items-center justify-center hover:bg-emerald-700 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingClassId(null)}
                          aria-label="إلغاء"
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-300 text-slate-600 inline-flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <div className="text-base font-bold text-[#1e293b] flex items-center gap-2">
                            <span className="text-xs font-mono-num text-slate-400">
                              #{cls.order}
                            </span>
                            <span className="truncate">{cls.name}</span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {srvCount} خادم مسجل
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => startEditClass(cls)}
                            className="min-h-[44px] px-3 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-[#1e293b] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                            <span>تعديل</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                type: 'class',
                                id: cls.id,
                                label: cls.name,
                                warning:
                                  srvCount > 0
                                    ? `يوجد ${srvCount} خادم مرتبطين بهذا الفصل.`
                                    : undefined,
                              })
                            }
                            className="min-h-[44px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB 2: SERVANTS ===================== */}
      {subTab === 'servants' && (
        <div className="space-y-5">
          {classes.length === 0 ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-900">
              <span>يرجى إضافة فصل واحد على الأقل أولاً قبل إضافة الخدام.</span>
              <button
                type="button"
                disabled={seedingClasses}
                onClick={() => void handleSeedGrade4Classes()}
                className="min-h-[44px] px-4 rounded-xl bg-[#0f766e] text-white text-xs font-bold hover:bg-[#115e59] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {seedingClasses
                    ? 'جارٍ إضافة الفصول...'
                    : 'إضافة فصول رابعة ابتدائي الـ 5 تلقائيًا'}
                </span>
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleAddServant}
              className="bg-white border border-[#e2e8f0] rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="new-servant-name"
                  className="block text-xs font-semibold text-slate-700"
                >
                  اسم الخادم
                </label>
                <input
                  id="new-servant-name"
                  type="text"
                  maxLength={100}
                  value={newServantName}
                  onChange={(e) => setNewServantName(e.target.value)}
                  placeholder="مثال: أ. مينا جرجس"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-servant-class"
                  className="block text-xs font-semibold text-slate-700"
                >
                  الفصل
                </label>
                <select
                  id="new-servant-class"
                  value={effectiveNewServantClassId}
                  onChange={(e) => setNewServantClassId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 bg-white text-sm text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                >
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-servant-phone"
                  className="block text-xs font-semibold text-slate-700"
                >
                  رقم الهاتف (اختياري)
                </label>
                <input
                  id="new-servant-phone"
                  type="tel"
                  dir="ltr"
                  maxLength={30}
                  value={newServantPhone}
                  onChange={(e) => setNewServantPhone(e.target.value)}
                  placeholder="012xxxxxxxx"
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 bg-white text-sm text-left font-mono-num text-[#1e293b] focus:outline-none focus:ring-2 focus:ring-[#0f766e]/20 focus:border-[#0f766e]"
                />
              </div>

              <button
                type="submit"
                disabled={!newServantName.trim() || !effectiveNewServantClassId}
                className="min-h-[44px] px-5 rounded-xl bg-[#0f766e] text-white text-sm font-semibold hover:bg-[#115e59] disabled:opacity-50 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة خادم</span>
              </button>
            </form>
          )}

          <div className="flex items-center justify-between gap-3">
            <select
              aria-label="تصفية الخدام حسب الفصل"
              value={servantClassFilter}
              onChange={(e) => setServantClassFilter(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-xl border border-[#e2e8f0] bg-white text-sm font-medium text-[#1e293b] cursor-pointer"
            >
              <option value="all">كل الفصول ({servants.length})</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#e2e8f0] rounded-2xl divide-y divide-slate-100 overflow-hidden">
            {filteredServants.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                لا يوجد خدام في هذا التصنيف بعد.
              </div>
            ) : (
              filteredServants.map((srv) => {
                const isEditing = editingServantId === srv.id;

                return (
                  <div
                    key={srv.id}
                    className={`p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                      !srv.active ? 'bg-slate-50/70' : ''
                    }`}
                  >
                    {isEditing ? (
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                        <input
                          type="text"
                          maxLength={100}
                          value={editServantName}
                          onChange={(e) => setEditServantName(e.target.value)}
                          className="min-h-[44px] px-3 rounded-xl border border-[#0f766e] text-sm"
                        />
                        <select
                          value={editServantClassId}
                          onChange={(e) => setEditServantClassId(e.target.value)}
                          className="min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm bg-white"
                        >
                          {classes.map((cls) => (
                            <option key={cls.id} value={cls.id}>
                              {cls.name}
                            </option>
                          ))}
                        </select>
                        <input
                          type="tel"
                          dir="ltr"
                          maxLength={30}
                          value={editServantPhone}
                          onChange={(e) => setEditServantPhone(e.target.value)}
                          className="min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm text-left font-mono-num"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => void handleSaveServantEdit(srv.id)}
                            aria-label="حفظ"
                            className="min-h-[44px] px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-emerald-700 cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>حفظ</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingServantId(null)}
                            aria-label="إلغاء"
                            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-300 text-slate-600 inline-flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenServantProfile(srv.id)}
                              className={`text-base font-bold truncate text-right hover:text-[#0f766e] hover:underline underline-offset-4 transition-colors cursor-pointer ${
                                srv.active
                                  ? 'text-[#1e293b]'
                                  : 'text-slate-400 line-through'
                              }`}
                            >
                              {srv.name}
                            </button>
                            {!srv.active && (
                              <span className="text-xs font-semibold text-slate-500">
                                (غير نشط)
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{classMap.get(srv.classId) ?? 'غير محدد'}</span>
                            {srv.phone && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span dir="ltr" className="font-mono-num">
                                  {srv.phone}
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void toggleServantActive(srv)}
                            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                              srv.active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {srv.active ? (
                              <>
                                <UserCheck className="w-4 h-4" />
                                <span>نشط</span>
                              </>
                            ) : (
                              <>
                                <UserX className="w-4 h-4" />
                                <span>تفعيل</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => startEditServant(srv)}
                            className="min-h-[44px] px-3 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-[#1e293b] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                            <span>تعديل</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDelete({
                                type: 'servant',
                                id: srv.id,
                                label: srv.name,
                              })
                            }
                            className="min-h-[44px] px-3 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>حذف</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Safe Delete Confirmation Modal (Bottom Sheet on Mobile) */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmDelete(null);
          }}
        >
          <div className="bg-white w-full sm:max-w-sm max-h-[90dvh] rounded-t-3xl sm:rounded-2xl border border-[#e2e8f0] overflow-y-auto touch-scroll-y shadow-2xl">
            <div className="sm:hidden pt-2.5 pb-0.5 flex justify-center">
              <span className="w-10 h-1.5 rounded-full bg-slate-300" aria-hidden="true" />
            </div>
            <div className="p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-4">
              <h3 className="text-base font-bold text-[#1e293b]">تأكيد الحذف</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                هل تريد حذف <strong>«{confirmDelete.label}»</strong>؟ لا يمكن التراجع عن هذا الإجراء.
              </p>
              {confirmDelete.warning && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  {confirmDelete.warning}
                </p>
              )}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => void executeConfirmedDelete()}
                  className="min-h-[44px] px-5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 cursor-pointer"
                >
                  تأكيد الحذف
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
