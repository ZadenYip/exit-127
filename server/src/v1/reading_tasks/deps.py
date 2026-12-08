from typing import Annotated

from fastapi import Depends

from infra.pg.pg import PGSessionDep
from v1.classes.repo import ClassRepo
from v1.reading_tasks.repo import ReadingTaskRepo
from v1.reading_tasks.services.teacher import TeacherReadingTaskSvc


def get_teacher_reading_task_svc(session: PGSessionDep) -> TeacherReadingTaskSvc:
    return TeacherReadingTaskSvc(ReadingTaskRepo(session), ClassRepo(session))


TeacherReadingTaskSvcDep = Annotated[
    TeacherReadingTaskSvc, Depends(get_teacher_reading_task_svc)
]
