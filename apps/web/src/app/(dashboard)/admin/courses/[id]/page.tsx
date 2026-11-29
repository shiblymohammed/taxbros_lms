'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Image from 'next/image';
import { Layers, Plus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CourseEnrollmentsCard } from '@/components/features/admin/course-enrollments-card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { coursesApi, modulesApi, lessonsApi, CourseWithModules, Module, Lesson } from '@/lib/api';
import { useToast } from '@/components/ui/toast';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AddQuizDialog,
  QuizSlot,
  type QuizTarget,
} from '@/components/features/admin/course-quizzes';
import { InlineWave, PageLoader } from '@/components/ui/wave-loader';
import { LessonDialog, type LessonDialogTarget } from '@/components/features/admin/lesson-dialog';
import { quizAdminApi, type AdminQuiz } from '@/lib/admin-api';

export default function CourseEditorPage() {
  const router = useRouter();
  const params = useParams();
  const { toast } = useToast();
  const courseId = params.id as string;

  const [course, setCourse] = useState<CourseWithModules | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Edit states
  const [editedTitle, setEditedTitle] = useState('');
  const [editedDescription, setEditedDescription] = useState('');
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'module' | 'lesson';
    id: string;
    title: string;
  } | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);
  const [coverImagePreview, setCoverImagePreview] = useState<string | null>(null);

  // Module/Lesson modals
  const [isAddModuleOpen, setIsAddModuleOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<Module | null>(null);
  const [savingModule, setSavingModule] = useState(false);
  const [lessonTarget, setLessonTarget] = useState<LessonDialogTarget | null>(null);

  // Quizzes of this course: after a lesson, at the end of a module, or for the whole course
  const [quizzes, setQuizzes] = useState<AdminQuiz[]>([]);
  const [quizTarget, setQuizTarget] = useState<QuizTarget | null>(null);
  const loadQuizzes = useCallback(async () => {
    try {
      const all = await quizAdminApi.list();
      setQuizzes(all.filter((q) => q.owningCourseId === courseId));
    } catch {
      // The builder still works; the quiz places show as empty
    }
  }, [courseId]);
  useEffect(() => {
    let cancelled = false;
    quizAdminApi
      .list()
      .then((all) => !cancelled && setQuizzes(all.filter((q) => q.owningCourseId === courseId)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [courseId]);
  const quizzesFor = (type: QuizTarget['type'], id: string) =>
    quizzes.filter(
      (q) =>
        q.attachmentType === type &&
        (type === 'LESSON'
          ? q.lessonId === id
          : type === 'MODULE'
            ? q.moduleId === id
            : q.courseId === id)
    );

  // Form states
  const [moduleForm, setModuleForm] = useState({ title: '', description: '' });

  /**
   * Loads the course. Only the first load shows the page loader; later calls (after adding or
   * editing a module or lesson) refresh the data in place, so the page keeps its scroll position.
   * The course details form keeps what the user typed unless asked to reset it.
   */
  const fetchCourse = useCallback(
    async (opts: { resetForm?: boolean } = {}) => {
      try {
        const data = await coursesApi.getCourseWithModules(courseId);
        setCourse(data);
        if (opts.resetForm) {
          setEditedTitle(data.title);
          setEditedDescription(data.description || '');
          setCoverImagePreview(data.coverImage || null);
        }
        setError(null);
      } catch (err: any) {
        console.error('Failed to fetch course:', err);
        setError(err.response?.data?.message || 'Failed to load course');
      } finally {
        setLoading(false);
      }
    },
    [courseId]
  );

  useEffect(() => {
    if (courseId) {
      fetchCourse({ resetForm: true });
    }
  }, [courseId, fetchCourse]);

  const handleSaveCourse = async () => {
    if (!editedTitle.trim()) {
      toast({
        title: 'Check the form',
        description: 'Course title is required',
        variant: 'destructive',
      });
      return;
    }

    try {
      setIsSaving(true);

      // Upload cover image if changed
      let coverImageUrl = course?.coverImage;
      if (coverImageFile) {
        // The API stores the image and sets it on the course
        const uploadResult = await coursesApi.uploadCoverImage(courseId, coverImageFile);
        coverImageUrl = uploadResult.coverImage;
      }

      await coursesApi.updateCourse(courseId, {
        title: editedTitle,
        description: editedDescription || undefined,
        coverImage: coverImageUrl ?? undefined,
      });

      toast({ title: 'Course saved', description: 'Your changes to the course details are live.' });
      setCoverImageFile(null);
      // Stay here: refresh in place so the editor keeps its position
      fetchCourse({ resetForm: true });
    } catch (err: any) {
      console.error('Failed to update course:', err);
      toast({
        title: 'Something went wrong',
        description: err.response?.data?.message || 'Failed to update course',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCoverImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        toast({
          title: 'Something went wrong',
          description: 'Image size must be less than 2MB',
          variant: 'destructive',
        });
        return;
      }
      setCoverImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleTogglePublish = async () => {
    if (!course) return;

    try {
      if (course.status === 'PUBLISHED') {
        await coursesApi.unpublishCourse(courseId);
        toast({ title: 'Course unpublished', description: 'Students can no longer open it.' });
      } else {
        await coursesApi.publishCourse(courseId);
        toast({ title: 'Course published', description: 'Enrolled students can now see it.' });
      }
      fetchCourse();
    } catch (err: any) {
      toast({
        title: 'Something went wrong',
        description: err.response?.data?.message || 'Failed to update status',
        variant: 'destructive',
      });
    }
  };

  const handleAddModule = async () => {
    if (!moduleForm.title.trim()) {
      toast({
        title: 'Check the form',
        description: 'Module title is required',
        variant: 'destructive',
      });
      return;
    }

    setSavingModule(true);
    try {
      const displayOrder = course?.modules?.length || 0;
      await modulesApi.createModule(courseId, {
        title: moduleForm.title,
        description: moduleForm.description || undefined,
        displayOrder,
      });

      toast({
        title: 'Module added',
        description: `“${moduleForm.title.trim()}” is ready for lessons.`,
      });
      setIsAddModuleOpen(false);
      setModuleForm({ title: '', description: '' });
      await fetchCourse();
    } catch (err: any) {
      toast({
        title: 'Module not added',
        description: err.response?.data?.message || 'Failed to add module',
        variant: 'destructive',
      });
    } finally {
      setSavingModule(false);
    }
  };

  const handleUpdateModule = async () => {
    if (!editingModule) return;
    if (!moduleForm.title.trim()) {
      toast({
        title: 'Check the form',
        description: 'Module title is required',
        variant: 'destructive',
      });
      return;
    }

    setSavingModule(true);
    try {
      await modulesApi.updateModule(editingModule.id, {
        title: moduleForm.title,
        description: moduleForm.description || undefined,
      });

      toast({ title: 'Module updated' });
      setEditingModule(null);
      setModuleForm({ title: '', description: '' });
      await fetchCourse();
    } catch (err: any) {
      toast({
        title: 'Module not updated',
        description: err.response?.data?.message || 'Failed to update module',
        variant: 'destructive',
      });
    } finally {
      setSavingModule(false);
    }
  };

  // Deletes are confirmed in an in-app dialog (window.confirm is blocked in some browsers and webviews)
  const confirmDelete = async () => {
    if (!pendingDelete) return;
    const { kind, id } = pendingDelete;
    setDeletingItem(true);
    try {
      if (kind === 'module') await modulesApi.deleteModule(id);
      else await lessonsApi.deleteLesson(id);
      toast({ title: kind === 'module' ? 'Module deleted' : 'Lesson deleted' });
      setPendingDelete(null);
      fetchCourse();
      // Its quizzes went with it
      loadQuizzes();
    } catch (err: any) {
      toast({
        title: kind === 'module' ? 'Module not deleted' : 'Lesson not deleted',
        description: err.response?.data?.message || `Failed to delete ${kind}`,
        variant: 'destructive',
      });
    } finally {
      setDeletingItem(false);
    }
  };

  const handleToggleLessonPublish = async (lesson: Lesson) => {
    try {
      if (lesson.status === 'PUBLISHED') {
        await lessonsApi.unpublishLesson(lesson.id);
        toast({
          title: 'Lesson unpublished',
          description: `“${lesson.title}” is hidden from students.`,
        });
      } else {
        await lessonsApi.publishLesson(lesson.id);
        toast({
          title: 'Lesson published',
          description: `“${lesson.title}” is visible to students.`,
        });
      }
      fetchCourse();
    } catch (err: any) {
      toast({
        title: 'Something went wrong',
        description: err.response?.data?.message || 'Failed to update lesson status',
        variant: 'destructive',
      });
    }
  };

  /** Edit a lesson (and its quiz); `withQuiz` opens it with "requires a quiz" switched on. */
  const openLessonEditor = (
    module: Module,
    moduleIndex: number,
    lesson: Lesson,
    withQuiz = false
  ) => {
    const quiz = quizzesFor('LESSON', lesson.id)[0];
    setLessonTarget({
      mode: 'edit',
      moduleId: module.id,
      moduleLabel: `${moduleIndex + 1}. ${module.title}`,
      lesson,
      quiz,
      startWithQuiz: withQuiz,
    });
  };

  const openEditModule = (module: Module) => {
    setEditingModule(module);
    setModuleForm({
      title: module.title,
      description: module.description || '',
    });
  };

  if (loading && !course) {
    return <PageLoader label="Loading course…" />;
  }

  if (error || !course) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 text-lg">{error || 'Course not found'}</p>
          <Button onClick={() => router.push('/admin/courses')} className="mt-4">
            Back to Courses
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <Button
              onClick={() => router.push('/admin/courses')}
              variant="outline"
              className="mb-4"
            >
              ← Back to Courses
            </Button>
            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Course Editor</h1>
          </div>
          <div className="flex gap-2">
            <Badge
              className={
                course.status === 'PUBLISHED'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-yellow-100 text-yellow-800'
              }
            >
              {course.status}
            </Badge>
          </div>
        </div>

        {/* Course Details Card */}
        <Card className="mb-6 p-4 sm:p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Course Details</h2>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Cover Image */}
            <div>
              <Label>Cover Image</Label>
              <div className="mt-2">
                {coverImagePreview ? (
                  <div className="relative h-48 w-full">
                    {/* Preview may be a local blob: URL, so skip the optimiser */}
                    <Image
                      src={coverImagePreview}
                      alt="Cover"
                      fill
                      unoptimized
                      sizes="(min-width: 768px) 50vw, 100vw"
                      className="object-cover rounded-lg"
                    />
                    <Button
                      onClick={() => {
                        setCoverImageFile(null);
                        setCoverImagePreview(course.coverImage || null);
                      }}
                      variant="outline"
                      className="mt-2 w-full"
                    >
                      Remove
                    </Button>
                  </div>
                ) : (
                  <div className="w-full h-48 bg-gray-200 rounded-lg flex items-center justify-center">
                    <span className="text-gray-500">No image</span>
                  </div>
                )}
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleCoverImageChange}
                  className="mt-2"
                />
                <p className="text-xs text-gray-500 mt-1">Max 2MB, will resize to 1200px width</p>
              </div>
            </div>

            {/* Course Info */}
            <div className="lg:col-span-2">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="title">Title *</Label>
                  <Input
                    id="title"
                    value={editedTitle}
                    onChange={(e) => setEditedTitle(e.target.value)}
                    placeholder="Course title"
                  />
                </div>

                <div>
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={editedDescription}
                    onChange={(e) => setEditedDescription(e.target.value)}
                    placeholder="Course description"
                    rows={4}
                  />
                </div>

                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={handleSaveCourse}

                    disabled={isSaving}
                  >
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </Button>
                  <Button onClick={handleTogglePublish} variant="outline">
                    {course.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Modules Section */}
        <Card className="p-4 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-gray-900">Modules & Lessons</h2>
            <Button onClick={() => setIsAddModuleOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add module
            </Button>
          </div>

          {course.modules && course.modules.length > 0 ? (
            <div className="space-y-4">
              {course.modules
                .sort((a, b) => a.displayOrder - b.displayOrder)
                .map((module, moduleIndex) => (
                  <Card key={module.id} className="bg-gray-50 p-3 sm:p-4">
                    <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {moduleIndex + 1}. {module.title}
                        </h3>
                        {module.description && (
                          <p className="text-gray-600 text-sm mt-1">{module.description}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button
                          onClick={() => openEditModule(module)}
                          variant="outline"
                          className="text-sm"
                        >
                          Edit
                        </Button>
                        <Button
                          onClick={() =>
                            setLessonTarget({
                              mode: 'create',
                              moduleId: module.id,
                              moduleLabel: `${moduleIndex + 1}. ${module.title}`,
                              displayOrder: module.lessons?.length ?? 0,
                            })
                          }
                          className="text-sm"
                        >
                          + Lesson
                        </Button>
                        <Button
                          onClick={() =>
                            setPendingDelete({ kind: 'module', id: module.id, title: module.title })
                          }
                          variant="outline"
                          className="text-sm text-red-600 hover:text-red-700"
                        >
                          Delete
                        </Button>
                      </div>
                    </div>

                    {/* Lessons */}
                    {module.lessons && module.lessons.length > 0 ? (
                      <div className="mt-3 space-y-2 sm:pl-4">
                        {module.lessons
                          .sort((a, b) => a.displayOrder - b.displayOrder)
                          .map((lesson, lessonIndex) => (
                            <div key={lesson.id} className="space-y-1.5">
                              <div className="flex flex-col gap-3 rounded border border-gray-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium text-gray-900">
                                      {moduleIndex + 1}.{lessonIndex + 1} {lesson.title}
                                    </span>
                                    <Badge
                                      className={
                                        lesson.status === 'PUBLISHED'
                                          ? 'bg-green-100 text-green-800 text-xs'
                                          : 'bg-gray-100 text-gray-800 text-xs'
                                      }
                                    >
                                      {lesson.status}
                                    </Badge>
                                    {quizzesFor('LESSON', lesson.id).some(
                                      (q) => q.status === 'PUBLISHED'
                                    ) && (
                                      <Badge className="bg-brand-soft text-xs text-brand-strong">
                                        Quiz required
                                      </Badge>
                                    )}
                                  </div>
                                  {lesson.description && (
                                    <p className="text-gray-600 text-xs mt-1">
                                      {lesson.description}
                                    </p>
                                  )}
                                  <p className="mt-1 break-all text-xs text-gray-500">
                                    Video: {lesson.videoUrl}
                                    {lesson.duration &&
                                      ` • ${Math.floor(lesson.duration / 60)}m ${lesson.duration % 60}s`}
                                  </p>
                                </div>
                                <div className="flex shrink-0 flex-wrap gap-2 sm:ml-4">
                                  <Button
                                    onClick={() => openLessonEditor(module, moduleIndex, lesson)}
                                    variant="outline"
                                    className="text-xs"
                                  >
                                    Edit
                                  </Button>
                                  <Button
                                    onClick={() => handleToggleLessonPublish(lesson)}
                                    variant="outline"
                                    className="text-xs"
                                  >
                                    {lesson.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
                                  </Button>
                                  <Button
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'lesson',
                                        id: lesson.id,
                                        title: lesson.title,
                                      })
                                    }
                                    variant="outline"
                                    className="text-xs text-red-600 hover:text-red-700"
                                  >
                                    Delete
                                  </Button>
                                </div>
                              </div>
                              <QuizSlot
                                className="ml-4 sm:ml-6"
                                label="Quiz after this lesson"
                                hint="Optional. Students must pass it before the next lesson opens."
                                quizzes={quizzesFor('LESSON', lesson.id)}
                                courseId={courseId}
                                onAdd={() => openLessonEditor(module, moduleIndex, lesson, true)}
                              />
                            </div>
                          ))}
                      </div>
                    ) : (
                      <p className="mt-2 rounded-lg border border-dashed bg-white/60 px-4 py-3 text-sm text-gray-500 sm:ml-4">
                        No lessons in this module yet. Use{' '}
                        <span className="font-medium text-gray-700">+ Lesson</span> to add one.
                      </p>
                    )}
                    <QuizSlot
                      className="mt-3 sm:ml-4"
                      label="Module test"
                      hint="Optional. Opens after every lesson in this module; students must pass it before the next module."
                      quizzes={quizzesFor('MODULE', module.id)}
                      courseId={courseId}
                      onAdd={() =>
                        setQuizTarget({
                          type: 'MODULE',
                          courseId,
                          moduleId: module.id,
                          where: `End of module ${moduleIndex + 1}. ${module.title}`,
                          title: `${module.title} test`,
                        })
                      }
                    />
                  </Card>
                ))}
            </div>
          ) : (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-brand/30 bg-brand-soft/20 px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-brand-strong">
                <Layers className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-semibold text-gray-900">No modules yet</h3>
              <p className="mt-1 max-w-sm text-sm text-gray-600">
                Modules group your lessons into topics, like “Introduction to GST”. Add the first
                one to start building the course.
              </p>
              <Button onClick={() => setIsAddModuleOpen(true)} className="mt-5 gap-1.5">
                <Plus className="h-4 w-4" aria-hidden="true" /> Add first module
              </Button>
            </div>
          )}
        </Card>

        <Card className="mt-6 p-4 sm:p-6">
          <h2 className="mb-3 text-xl font-semibold text-gray-900">Final course test</h2>
          <QuizSlot
            label="Course test"
            hint="Optional. Any enrolled student can take it; you set the number of attempts."
            quizzes={quizzesFor('COURSE', courseId)}
            courseId={courseId}
            onAdd={() =>
              setQuizTarget({
                type: 'COURSE',
                courseId,
                where: `The whole course: ${course.title}`,
                title: `${course.title} final test`,
              })
            }
          />
        </Card>

        <AddQuizDialog target={quizTarget} onClose={() => setQuizTarget(null)} />

        <CourseEnrollmentsCard courseId={courseId} published={course.status === 'PUBLISHED'} />

        <ConfirmDialog
          open={!!pendingDelete}
          title={pendingDelete?.kind === 'module' ? 'Delete module?' : 'Delete lesson?'}
          description={
            pendingDelete
              ? pendingDelete.kind === 'module'
                ? `"${pendingDelete.title}" and all its lessons and quizzes will be deleted, with any student progress on them.`
                : `"${pendingDelete.title}" and its quizzes will be deleted, with any student progress on it.`
              : ''
          }
          confirmLabel="Delete"
          destructive
          busy={deletingItem}
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />

        {/* Add Module Modal */}
        <Dialog
          open={isAddModuleOpen}
          onOpenChange={(open) => {
            if (!open) {
              setIsAddModuleOpen(false);
              setModuleForm({ title: '', description: '' });
            }
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add Module</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="module-title">Module Title *</Label>
                <Input
                  id="module-title"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && !savingModule && handleAddModule()}
                  value={moduleForm.title}
                  onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                  placeholder="Enter module title"
                />
              </div>

              <div>
                <Label htmlFor="module-description">Description</Label>
                <Textarea
                  id="module-description"
                  value={moduleForm.description}
                  onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
                  placeholder="Enter module description"
                  rows={3}
                />
              </div>
            </div>

            <div className="mt-2 flex gap-3">
              <Button
                onClick={() => {
                  setIsAddModuleOpen(false);
                  setModuleForm({ title: '', description: '' });
                }}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button onClick={handleAddModule} disabled={savingModule} className="flex-1 gap-2">
                {savingModule && <InlineWave />}
                {savingModule ? 'Adding…' : 'Add module'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Module Modal */}
        <Dialog
          open={!!editingModule}
          onOpenChange={(open) => {
            if (!open) {
              setEditingModule(null);
              setModuleForm({ title: '', description: '' });
            }
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Module</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-module-title">Module Title *</Label>
                <Input
                  id="edit-module-title"
                  onKeyDown={(e) => e.key === 'Enter' && !savingModule && handleUpdateModule()}
                  value={moduleForm.title}
                  onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
                  placeholder="Enter module title"
                />
              </div>

              <div>
                <Label htmlFor="edit-module-description">Description</Label>
                <Textarea
                  id="edit-module-description"
                  value={moduleForm.description}
                  onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
                  placeholder="Enter module description"
                  rows={3}
                />
              </div>
            </div>

            <div className="mt-2 flex gap-3">
              <Button
                onClick={() => {
                  setEditingModule(null);
                  setModuleForm({ title: '', description: '' });
                }}
                variant="outline"
                className="flex-1"
              >
                Cancel
              </Button>
              <Button onClick={handleUpdateModule} disabled={savingModule} className="flex-1 gap-2">
                {savingModule && <InlineWave />}
                {savingModule ? 'Saving…' : 'Save module'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <LessonDialog
          target={lessonTarget}
          onClose={() => setLessonTarget(null)}
          onSaved={() => {
            setLessonTarget(null);
            // Refresh in place: the page stays where it is
            fetchCourse();
            loadQuizzes();
          }}
        />
      </div>
    </div>
  );
}
