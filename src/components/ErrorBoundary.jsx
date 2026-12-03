import { Component } from 'react';

/** 렌더링 중 예기치 못한 오류가 나도 흰 화면 대신 안내 화면을 보여준다. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('화면 렌더링 오류:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <section className="onboarding-wrap">
        <div className="onboarding-card error-card">
          <div className="complete-icon">😵</div>
          <h1>화면을 표시하는 중 문제가 생겼어요</h1>
          <p>새로고침해도 계속 같은 문제가 생기면 선생님께 알려주세요.</p>
          <pre className="error-detail">{String(this.state.error?.message || this.state.error)}</pre>
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() => {
              window.location.hash = '#/';
              window.location.reload();
            }}
          >
            처음 화면으로 새로고침
          </button>
        </div>
      </section>
    );
  }
}
