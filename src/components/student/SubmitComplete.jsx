/** 학생 제출 완료 화면 */
export default function SubmitComplete({ result, onBackToSubjects, onBackToChecklist, onRetry }) {
  const failed = result.syncStatus === 'failed';
  return (
    <section className="complete-wrap">
      <div className={`complete-card ${failed ? 'warning' : ''}`}>
        <div className="complete-icon" aria-hidden="true">
          {failed ? '⚠️' : '🎉'}
        </div>
        <h2>{failed ? '기기에 저장되었어요' : '전송이 완료되었습니다!'}</h2>
        <p>
          {failed ? (
            <>
              인터넷 연결 문제로 <strong>{result.subjectName}</strong> 제출 내용을 아직 선생님께
              보내지 못했어요. 아래 버튼으로 다시 보내거나, 인터넷이 연결되면 자동으로 다시
              전송됩니다.
            </>
          ) : (
            <>
              <strong>{result.subjectName}</strong> 오늘의 숙제와 체크리스트가 선생님께 정상적으로
              제출되었습니다.
            </>
          )}
        </p>
        <div className="complete-summary">
          <div>
            <span>오늘의 숙제</span>
            <strong>
              {result.homeworkDoneCount} / {result.homeworkTotalCount} 완료
            </strong>
          </div>
          {(result.checklistSummary || []).map((g) => (
            <div key={g.title}>
              <span>{g.title}</span>
              <strong>
                {g.checkedCount} / {g.totalCount}
              </strong>
            </div>
          ))}
        </div>
        <div className="complete-actions">
          {failed && (
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              다시 보내기
            </button>
          )}
          <button
            type="button"
            className={`btn ${failed ? 'btn-secondary' : 'btn-primary'}`}
            onClick={onBackToSubjects}
          >
            과목 선택으로 돌아가기
          </button>
          <button type="button" className="btn btn-secondary" onClick={onBackToChecklist}>
            체크리스트 다시 보기
          </button>
        </div>
      </div>
    </section>
  );
}
