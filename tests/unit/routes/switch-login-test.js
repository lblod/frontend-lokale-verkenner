import { module, test } from 'qunit';
import sinon from 'sinon';
import { setupTest } from 'frontend-lokale-verkenner/tests/helpers';
import SwitchLoginRoute from 'frontend-lokale-verkenner/routes/switch-login';

module('Unit | Route | switch-login', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    this.owner.register('route:switch-login', SwitchLoginRoute);
  });

  hooks.afterEach(function () {
    sinon.restore();
  });

  test('it sends a visitor without a session to the login route', function (assert) {
    const route = this.owner.lookup('route:switch-login');
    const session = this.owner.lookup('service:session');
    const prohibitAuthentication = sinon
      .stub(session, 'prohibitAuthentication')
      .returns(true);
    const replaceWith = sinon.stub(
      this.owner.lookup('service:router'),
      'replaceWith',
    );

    route.beforeModel();

    assert.true(prohibitAuthentication.calledOnceWithExactly('index'));
    assert.true(replaceWith.calledOnceWithExactly('auth.login'));
  });

  test('it leaves an authenticated visitor on the index', function (assert) {
    const route = this.owner.lookup('route:switch-login');
    const session = this.owner.lookup('service:session');
    sinon.stub(session, 'prohibitAuthentication').returns(false);
    const replaceWith = sinon.stub(
      this.owner.lookup('service:router'),
      'replaceWith',
    );

    route.beforeModel();

    assert.true(replaceWith.notCalled);
  });
});
