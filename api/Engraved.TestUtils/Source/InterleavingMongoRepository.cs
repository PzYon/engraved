using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Engraved.Core.Application.Persistence.Repositories;
using Engraved.Core.Domain.Journals;
using Engraved.Core.Domain.Users;
using Engraved.Persistence.Mongo;

namespace Engraved.TestUtils;

// Makes races reproducible: whoever loads a user or journal through the interfaces only gets it once
// the registered action has completed, and therefore goes on with stale data.
public class InterleavingMongoRepository(
  MongoDatabaseClient mongoDatabaseClient
) : TestMongoRepository(mongoDatabaseClient), IUnrestrictedRepository
{
  private readonly Dictionary<string, Func<Task>> _actions = new();

  // The action runs only once, so it can use this repository itself.
  public void AfterNextLoadOf(string id, Func<Task> action)
  {
    _actions[id] = action;
  }

  async Task<IUser?> IUserRepository.GetUser(string nameOrId)
  {
    IUser? user = await GetUser(nameOrId);
    await RunAction(nameOrId);
    return user;
  }

  async Task<IJournal?> IJournalRepository.GetJournal(string journalId)
  {
    IJournal? journal = await GetJournal(journalId);
    await RunAction(journalId);
    return journal;
  }

  private async Task RunAction(string id)
  {
    if (_actions.Remove(id, out Func<Task>? action))
    {
      await action();
    }
  }
}
